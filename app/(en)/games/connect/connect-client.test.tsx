// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Which query is which: getMyGamesPlayer and getMyDriver are told apart by
// their function name, as convex/react's references carry it.
const store = vi.hoisted(() => ({
  player: null as unknown,
  driver: null as unknown,
  claim: (() => undefined) as unknown,
}));

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: true, user: { username: "ada", firstName: "Ada" } }),
}));
vi.mock("convex/react", async () => {
  const { getFunctionName } = await import("convex/server");
  return {
    useConvexAuth: () => ({ isAuthenticated: true }),
    useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      args === "skip" ? undefined : getFunctionName(ref) === "games:getMyGamesPlayer" ? store.player : store.driver,
    useMutation: () => store.claim,
  };
});
vi.mock("@/components/AccountControls", () => ({ AccountControls: () => null }));

import ConnectClient, { ConnectGate, type ClaimFn } from "./connect-client";

beforeEach(() => {
  window.history.replaceState(null, "", "/games/connect");
  store.player = null;
  store.driver = null;
  store.claim = vi.fn();
});
afterEach(cleanup);

function submit() {
  fireEvent.submit(screen.getByRole("button").closest("form")!);
}

const failing = (result: Awaited<ReturnType<ClaimFn>>): ClaimFn => vi.fn(async () => result);

describe("connecting a game", () => {
  test("success names the game, and focus lands on a panel that reads both lines", async () => {
    const claim: ClaimFn = vi.fn(async () => ({ ok: true as const, game: "dash" }));
    render(<ConnectClient claim={claim} initialCode="WKQR-3468" titles={{ dash: "Coin Dash" }} />);
    submit();
    const panel = await screen.findByRole("group", { name: "Coin Dash connected" });
    expect(panel).toHaveAccessibleDescription("You can return to Coin Dash.");
    expect(panel).not.toHaveAttribute("role", "status");
    await waitFor(() => expect(panel).toHaveFocus());
    expect(claim).toHaveBeenCalledWith({ userCode: "WKQR-3468" });
  });

  test("an unknown code marks the field, is read with it, and shows the format hint again", async () => {
    render(<ConnectClient claim={failing({ ok: false, code: "unknown_code" })} initialCode="WKQR-3468" />);
    const field = screen.getByLabelText("Code");
    expect(field).toBeRequired();
    expect(field).not.toHaveAccessibleDescription();
    submit();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("not recognized"));
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription(expect.stringContaining("Eight letters and numbers"));
    expect(field).toHaveAccessibleDescription(expect.stringContaining("not recognized"));
    await waitFor(() => expect(field).toHaveFocus());
  });

  test("a blank code is caught before anything is sent", async () => {
    const claim = vi.fn();
    render(<ConnectClient claim={claim} initialCode="" />);
    submit();
    const field = screen.getByLabelText("Code");
    await waitFor(() => expect(field).toHaveFocus());
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the code your game is speaking.");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(claim).not.toHaveBeenCalled();
  });

  test("the format hint stays while a turned-down code is corrected", async () => {
    render(<ConnectClient claim={failing({ ok: false, code: "unknown_code" })} initialCode="WKQR-3468" />);
    submit();
    const field = screen.getByLabelText("Code");
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    fireEvent.change(field, { target: { value: "WKQR-346" } });
    expect(field).not.toHaveAttribute("aria-invalid");
    expect(field).toHaveAccessibleDescription(expect.stringContaining("Eight letters and numbers"));
  });

  test("the same message twice is cleared in between, so the alert announces it again", async () => {
    render(<ConnectClient claim={vi.fn()} initialCode="" />);
    submit();
    const alert = screen.getByRole("alert");
    await waitFor(() => expect(alert).toHaveTextContent("Enter the code"));
    // Without the clearing render, React would find the same text and leave
    // the alert untouched, and a screen reader would say nothing.
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((batch) => records.push(...batch));
    observer.observe(alert, { childList: true, characterData: true, subtree: true });
    submit();
    await waitFor(() => expect(records.some((record) => record.addedNodes.length > 0)).toBe(true));
    observer.disconnect();
    expect(records.some((record) => record.removedNodes.length > 0)).toBe(true);
    expect(alert).toHaveTextContent("Enter the code");
  });

  test("a code put back in the address after the player typed it is not read as the game's", () => {
    window.history.replaceState(null, "", "/games/connect?code=WKQR-3468&game=freight-fate&typed=1");
    render(<ConnectClient claim={vi.fn()} initialCode="" />);
    expect(screen.getByLabelText("Code")).toHaveValue("WKQR-3468");
    expect(screen.getByRole("heading", { name: "Enter your code" })).toBeInTheDocument();
    expect(screen.queryByText(/Your game sent/)).toBeNull();
    expect(screen.getByLabelText("Code")).toHaveAccessibleDescription(expect.stringContaining("Eight letters"));
  });

  test("the live address wins over the props the server rendered with", () => {
    window.history.replaceState(null, "", "/games/connect?code=CQYX-NKGX&game=freight-fate");
    render(<ConnectClient claim={vi.fn()} initialCode="" />);
    expect(screen.getByLabelText("Code")).toHaveValue("CQYX-NKGX");
    expect(screen.getByText("Your game sent CQYX-NKGX.")).toBeInTheDocument();
  });

  test("an error that is not about the code is not read as the code's description", async () => {
    render(<ConnectClient claim={failing({ ok: false, code: "rate_limited" })} initialCode="WKQR-3468" />);
    submit();
    const alert = screen.getByRole("alert");
    await waitFor(() => expect(alert).toHaveTextContent("Too many attempts"));
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByLabelText("Code")).not.toHaveAccessibleDescription();
  });

  test("a player name asked up front is checked before sending", async () => {
    const claim = failing({ ok: false, code: "name_taken" });
    render(<ConnectClient claim={claim} initialCode="WKQR-3468" upfrontName="player" />);
    const name = screen.getByLabelText("Player name");
    fireEvent.change(name, { target: { value: "ab" } });
    submit();
    await waitFor(() => expect(name).toHaveFocus());
    expect(screen.getByText(/3 to 48 characters\./)).toBeInTheDocument();
    expect(claim).not.toHaveBeenCalled();
    fireEvent.change(name, { target: { value: "Ada" } });
    submit();
    await waitFor(() => expect(screen.getAllByText(/already taken/).length).toBeGreaterThan(0));
    expect(claim).toHaveBeenCalledWith({ userCode: "WKQR-3468", displayName: "Ada" });
    expect(screen.getByRole("button", { name: "Create player and connect" })).toBeInTheDocument();
  });
});

describe("a name the server asks for", () => {
  test("a driver name: the reason is read with the field, which takes focus, and the alert stays quiet", async () => {
    const claim = failing({ ok: false, code: "name_needed", game: "freight-fate" });
    render(<ConnectClient claim={claim} initialCode="WKQR-3468" prefillName="ada" />);
    expect(screen.queryByRole("textbox", { name: /name/i })).toBeNull();
    submit();
    const name = await screen.findByLabelText("Driver name");
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toBeRequired();
    expect(name).toHaveAccessibleDescription(
      expect.stringMatching(/^Choose a driver name to finish connecting Freight Fate\. 3 to 48 characters/),
    );
    // Not prefilled: a driver name is public.
    expect(name).toHaveValue("");
    expect(screen.getByRole("alert")).toHaveTextContent("");
    expect(screen.getByRole("heading", { name: "Choose a driver name" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create driver and connect this computer" })).toBeInTheDocument();
  });

  test("a hand-typed Freight Fate code: a rejected name reads under driver rules", async () => {
    const claim = vi
      .fn<ClaimFn>()
      .mockResolvedValueOnce({ ok: false, code: "name_needed", game: "freight-fate" })
      .mockResolvedValueOnce({ ok: false, code: "name_rejected", reason: "blocked" })
      .mockResolvedValueOnce({ ok: false, code: "name_taken" });
    render(<ConnectClient claim={claim} initialCode="" />);
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "wkqr3468" } });
    submit();
    const name = await screen.findByLabelText("Driver name");
    fireEvent.change(name, { target: { value: "Badname" } });
    submit();
    await waitFor(() => expect(name).toHaveAccessibleDescription(expect.stringContaining("driver naming rules")));
    expect(claim).toHaveBeenLastCalledWith({ userCode: "wkqr3468", displayName: "Badname" });
    fireEvent.change(name, { target: { value: "Night Hauler" } });
    submit();
    await waitFor(() => expect(screen.getAllByText("That driver name is already taken. Choose a different name.").length).toBeGreaterThan(0));
  });

  test("a player name, prefilled as before", async () => {
    render(
      <ConnectClient claim={failing({ ok: false, code: "name_needed", game: "wickets" })} initialCode="WKQR-3468" prefillName="ada" />,
    );
    submit();
    const name = await screen.findByLabelText("Player name");
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveValue("ada");
    expect(name).toHaveAccessibleDescription(expect.stringMatching(/^Choose a player name to finish connecting\./));
  });
});

describe("Freight Fate's computers", () => {
  test("Name this computer shows only when the address says the code is Freight Fate's", async () => {
    const claim: ClaimFn = vi.fn(async () => ({ ok: true as const, game: "freight-fate" }));
    const { unmount } = render(<ConnectClient claim={claim} initialCode="WKQR-3468" />);
    expect(screen.queryByLabelText(/Name this computer/)).toBeNull();
    unmount();
    render(<ConnectClient askComputer claim={claim} initialCode="WKQR-3468" titles={{ "freight-fate": "Freight Fate" }} />);
    fireEvent.change(screen.getByLabelText("Name this computer (optional)"), { target: { value: "Den laptop" } });
    submit();
    await screen.findByRole("group", { name: "Freight Fate connected" });
    expect(claim).toHaveBeenCalledWith({ userCode: "WKQR-3468", label: "Den laptop" });
  });

  test("ten computers: the sentence and the setup page link land together, and the address keeps the code", async () => {
    render(<ConnectClient claim={failing({ ok: false, code: "too_many_computers" })} initialCode="" />);
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "WKQR-3468" } });
    submit();
    const alert = screen.getByRole("alert");
    await waitFor(() => expect(alert).toHaveTextContent("maximum number of computers"));
    expect(screen.getByRole("link", { name: "Your computers on the Freight Fate setup page" })).toHaveAttribute(
      "href",
      "/freight-fate/online/setup",
    );
    await waitFor(() => expect(alert).toHaveFocus());
    const address = new URL(window.location.href).searchParams;
    expect(address.get("code")).toBe("WKQR-3468");
    expect(address.get("game")).toBe("freight-fate");
    expect(address.get("typed")).toBe("1");
  });
});

describe("the gate", () => {
  const titles = { wickets: "Wicket's", "freight-fate": "Freight Fate" };

  test("with no hint, an account with neither is not asked for a name up front", () => {
    render(<ConnectGate game={null} initialCode="WKQR-3468" titles={titles} />);
    expect(screen.queryByLabelText(/name/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Connect" })).toBeInTheDocument();
  });

  test("a Freight Fate hint asks an account with neither for a driver name, and offers Name this computer", () => {
    render(<ConnectGate game="freight-fate" initialCode="WKQR-3468" titles={titles} />);
    expect(screen.getByLabelText("Driver name")).toHaveValue("");
    expect(screen.getByLabelText("Name this computer (optional)")).toBeInTheDocument();
  });

  test("a Freight Fate hint on an account with a player asks nothing: the player's name is used", () => {
    store.player = { displayName: "Ada Lovelace", profileHidden: false, testerGames: [] };
    render(<ConnectGate game="freight-fate" initialCode="WKQR-3468" titles={titles} />);
    expect(screen.queryByLabelText("Driver name")).toBeNull();
  });

  test("a Wicket's hint asks an account with no player for a player name, prefilled", () => {
    store.driver = { driverId: "d", displayName: "Rig Hauler" };
    render(<ConnectGate game="wickets" initialCode="WKQR-3468" titles={titles} />);
    expect(screen.getByLabelText("Player name")).toHaveValue("ada");
    expect(screen.queryByLabelText(/Name this computer/)).toBeNull();
  });

  test("the hint in the live address counts, so Back finds the Freight Fate fields again", () => {
    window.history.replaceState(null, "", "/games/connect?code=WKQR-3468&game=freight-fate&typed=1");
    render(<ConnectGate game={null} initialCode="" titles={titles} />);
    expect(screen.getByLabelText("Name this computer (optional)")).toBeInTheDocument();
  });

  test("claims through the one mutation for any code", async () => {
    const claim = vi.fn(async () => ({ ok: true as const, game: "wickets" }));
    store.claim = claim;
    store.player = { displayName: "Ada Lovelace", profileHidden: false, testerGames: [] };
    render(<ConnectGate game="wickets" initialCode="WKQR-3468" titles={titles} />);
    submit();
    await screen.findByRole("group", { name: "Wicket's connected" });
    expect(claim).toHaveBeenCalledWith({ userCode: "WKQR-3468" });
  });
});
