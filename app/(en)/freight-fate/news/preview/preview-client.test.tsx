// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const convex = vi.hoisted(() => ({
  edition: undefined as unknown,
  write: vi.fn(),
  queryArgs: [] as unknown[],
}));
vi.mock("convex/react", () => ({
  useConvexAuth: () => ({ isLoading: false, isAuthenticated: true }),
  useQuery: (_query: unknown, args: unknown) => {
    convex.queryArgs.push(args);
    return convex.edition;
  },
  useMutation: () => (args: unknown) => convex.write(args),
}));

import { PaperPreviewClient } from "./preview-client";
import { PAPER_CHROME } from "@/lib/freight-fate-paper-page";

vi.mock("next/cache", () => ({
  unstable_cache: <Args extends unknown[], Result>(callback: (...args: Args) => Promise<Result>) =>
    (...args: Args) => callback(...args),
}));
vi.mock("@/lib/convex", () => ({ getConvexClient: () => null }));

function edition(extra: Record<string, unknown> = {}) {
  return {
    issue: 4, weekKey: "2026-11-16", periodStart: 1794805200000, periodEnd: 1795410000000, state: "published",
    publishedAt: null, sections: { road_report: "Road report" }, stories: [], records: [], standings: [], backPage: [],
    sinceMonday: null,
    articles: [{
      key: "road_and_weather", section: "road_report", paragraphs: ["Heavy rain met 9 loads."], drivers: [], absorbs: [],
      byline: "Ruth Calloway",
      trial: { writer: "Ruth Calloway", state: "printed", plain: ["The plain paragraph."] },
    }],
    disclosure: "The writers and the people they quote are made up. An AI model writes their pieces from the week's records.",
    ...extra,
  };
}

beforeEach(() => {
  convex.queryArgs = [];
  convex.write = vi.fn(async () => ({ ok: true }));
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the owner's preview", () => {
  test("reads the issue it is given, or the newest", () => {
    convex.edition = edition();
    render(<PaperPreviewClient chrome={PAPER_CHROME} issue={2} siteName="Orinks" />);
    render(<PaperPreviewClient chrome={PAPER_CHROME} siteName="Orinks" />);
    expect(convex.queryArgs).toContainEqual({ issue: 2 });
    expect(convex.queryArgs).toContainEqual({});
  });

  test("shows the plain version under a printed piece", () => {
    convex.edition = edition();
    render(<PaperPreviewClient chrome={PAPER_CHROME} siteName="Orinks" />);
    expect(screen.getByRole("heading", { level: 3, name: "Plain version" })).toBeTruthy();
    expect(screen.getByText("The plain paragraph.")).toBeTruthy();
  });

  test("no button while the writers are off", () => {
    convex.edition = edition();
    render(<PaperPreviewClient chrome={PAPER_CHROME} siteName="Orinks" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });

  test("the button asks for the issue's pieces, then stays focusable and says writing started", async () => {
    convex.edition = edition({ writerMode: "preview" });
    render(<PaperPreviewClient chrome={PAPER_CHROME} siteName="Orinks" />);
    const button = screen.getByRole("button", { name: "Write this issue's pieces" });
    const status = screen.getByRole("status");
    expect(button.getAttribute("type")).toBe("button");
    expect(status.textContent).toBe("");
    expect(button.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await act(async () => { fireEvent.click(button); });
    expect(convex.write).toHaveBeenCalledWith({ issue: 4 });
    expect(status.textContent).toBe("Writing started. It takes a minute or two.");
    expect(screen.getByText("Only you can see the writers' pieces.")).toBeTruthy();
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(false);
    await act(async () => { fireEvent.click(button); });
    expect(convex.write).toHaveBeenCalledTimes(1);
  });

  test("a press the backend refuses leaves the button as it was", async () => {
    convex.edition = edition({ writerMode: "preview" });
    convex.write = vi.fn(async () => ({ ok: false }));
    render(<PaperPreviewClient chrome={PAPER_CHROME} siteName="Orinks" />);
    const button = screen.getByRole("button", { name: "Write this issue's pieces" });
    await act(async () => { fireEvent.click(button); });
    expect(button.getAttribute("aria-disabled")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("The writers could not be started.");
  });

  test("a press that fails leaves the button as it was", async () => {
    convex.edition = edition({ writerMode: "on" });
    convex.write = vi.fn(async () => { throw new Error("offline"); });
    render(<PaperPreviewClient chrome={PAPER_CHROME} siteName="Orinks" />);
    const button = screen.getByRole("button", { name: "Write this issue's pieces" });
    await act(async () => { fireEvent.click(button); });
    expect(button.getAttribute("aria-disabled")).toBeNull();
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("The writers could not be started.");
    expect(button.getAttribute("aria-describedby")).toBe("paper-writers-mode");
    // A second press clears the line before it answers, so the failure is said again.
    let finish: () => void = () => undefined;
    convex.write = vi.fn(() => new Promise((_, reject) => { finish = () => reject(new Error("offline")); }));
    await act(async () => { fireEvent.click(button); });
    expect(status.textContent).toBe("");
    await act(async () => { finish(); });
    expect(status.textContent).toBe("The writers could not be started.");
    expect(screen.getByRole("status")).toBe(status);
    expect(screen.getByText("Readers can see the writers' pieces.")).toBeTruthy();
    // The mode line sits right before the button.
    expect(screen.getByText("Readers can see the writers' pieces.").nextElementSibling).toBe(button);
  });
});
