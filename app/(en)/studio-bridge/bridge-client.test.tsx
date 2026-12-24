// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { StudioBridge, type BridgeApi } from "./bridge-client";

vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, isSignedIn: true }) }));

afterEach(cleanup);

const address = "https://example.com/mcp";
const api = (over: Partial<BridgeApi> = {}): BridgeApi => ({
  linkName: async () => "DESK",
  approve: async () => true,
  computers: async () => [],
  remove: async () => {},
  ...over,
});
const list = () => screen.getByRole("heading", { name: "Your computers" });

test("a link asks first, then says the computer is connected", async () => {
  window.history.replaceState(null, "", "/studio-bridge?link=abc");
  // An older computer of the same name does not count as this one.
  const known = [{ id: 1, name: "DESK", connected: false }];
  const approve = vi.fn(async () => {
    known.push({ id: 2, name: "DESK", connected: true });
    return true;
  });
  const computers = async () => [...known];
  render(<StudioBridge address={address} api={api({ approve, computers })} link="abc" />);
  const button = await screen.findByRole("button", { name: "Connect DESK" });
  expect(screen.getByRole("heading", { name: "Connect DESK?" })).toHaveFocus();
  expect(approve).not.toHaveBeenCalled();
  fireEvent.click(button);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("DESK is connected."));
  expect(approve).toHaveBeenCalledWith("abc");
  expect(list()).toHaveFocus();
  expect(screen.queryByRole("button", { name: "Connect DESK" })).toBeNull();
  expect(screen.getByRole("button", { name: "Remove DESK, connected" })).toBeInTheDocument();
  expect(window.location.search).toBe("");
});

test("an old link says so and offers nothing", async () => {
  render(<StudioBridge address={address} api={api({ linkName: async () => null })} link="abc" />);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("too old"));
  expect(screen.queryByRole("button")).toBeNull();
});

test("removing a computer takes it off the list", async () => {
  const remove = vi.fn(async () => {});
  const computers = async () => [
    { id: 1, name: "DESK", connected: true },
    { id: 2, name: "LAPTOP", connected: false },
  ];
  render(<StudioBridge address={address} api={api({ computers, remove })} link="" />);
  expect(await screen.findByText("DESK, connected")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Remove DESK" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("DESK removed."));
  expect(remove).toHaveBeenCalledWith(1);
  expect(list()).toHaveFocus();
  expect(screen.getByText("LAPTOP, not connected")).toBeInTheDocument();
});

test("a failure is said and the button stays", async () => {
  const approve = async () => {
    throw new Error("offline");
  };
  render(<StudioBridge address={address} api={api({ approve })} link="abc" />);
  fireEvent.click(await screen.findByRole("button", { name: "Connect DESK" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("didn't work"));
  expect(screen.getByRole("button", { name: "Connect DESK" })).toBeInTheDocument();
});
