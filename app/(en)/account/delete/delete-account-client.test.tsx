// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DeleteAccountClient } from "./delete-account-client";

const mock = vi.hoisted(() => ({
  user: null as null | { id: string; primaryEmailAddress: { emailAddress: string } },
  session: null as null | { id: string },
  currentSession: null as null | { id: string },
  delete: vi.fn<() => Promise<void>>(),
}));

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, user: mock.user }),
  useSession: () => ({ isLoaded: true, session: mock.session }),
  useClerk: () => ({
    get user() { return mock.user ? { ...mock.user, delete: mock.delete } : null; },
    get session() { return mock.currentSession; },
  }),
  useReverification: (request: unknown) => request,
}));

vi.mock("@clerk/nextjs/errors", () => ({
  isReverificationCancelledError: (error: unknown) => error instanceof Error && error.message === "verification cancelled",
}));

beforeEach(() => {
  mock.user = { id: "user_synthetic", primaryEmailAddress: { emailAddress: "driver@example.test" } };
  mock.session = mock.currentSession = { id: "sess_synthetic" };
  mock.delete.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

function confirm() {
  fireEvent.click(screen.getByRole("checkbox", { name: /permanently delete/ }));
  return screen.getByRole("button", { name: "Delete account" });
}

test("signed-out players can sign in and return directly to deletion", () => {
  mock.user = mock.session = null;
  render(<DeleteAccountClient />);
  expect(screen.getByRole("link", { name: "Sign in to delete your account" }))
    .toHaveAttribute("href", "/sign-in?redirect_url=%2Faccount%2Fdelete");
  expect(screen.queryByRole("button", { name: "Delete account" })).not.toBeInTheDocument();
});

test("identifies the account, requires confirmation, and announces successful deletion", async () => {
  render(<DeleteAccountClient />);
  expect(screen.getByText("driver@example.test")).toBeInTheDocument();
  expect(screen.getByText(/Careers saved on your devices stay there/)).toBeInTheDocument();
  const button = screen.getByRole("button", { name: "Delete account" });
  expect(button).toHaveAttribute("aria-disabled", "true");
  fireEvent.submit(button.closest("form")!);
  expect(mock.delete).not.toHaveBeenCalled();

  fireEvent.click(confirm());
  expect(await screen.findByText("Your account was deleted.")).toHaveFocus();
  expect(mock.delete).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: "Delete account" })).not.toBeInTheDocument();
});

test("does not submit twice while deletion is pending", async () => {
  let finish!: () => void;
  mock.delete.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  render(<DeleteAccountClient />);
  const button = confirm();
  fireEvent.click(button);
  const form = button.closest("form")!;
  fireEvent.submit(form);
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(mock.delete).toHaveBeenCalledTimes(1);
  finish();
  expect(await screen.findByText("Your account was deleted.")).toBeInTheDocument();
});

test("will not delete after the active Clerk session changed", async () => {
  render(<DeleteAccountClient />);
  const button = confirm();
  mock.currentSession = { id: "sess_other" };
  fireEvent.click(button);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Could not confirm deletion"));
  expect(mock.delete).not.toHaveBeenCalled();
});

test.each([
  ["verification cancelled", "Verification canceled. Your account was not deleted."],
  ["network error", "Could not confirm deletion. If you are still signed in, try again."],
])("announces %s without claiming the account was deleted", async (reason, message) => {
  mock.delete.mockRejectedValue(new Error(reason));
  render(<DeleteAccountClient />);
  const button = confirm();
  fireEvent.click(button);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(message));
  expect(screen.queryByText("Your account was deleted.")).not.toBeInTheDocument();
  expect(button).toHaveAttribute("aria-disabled", "false");
});
