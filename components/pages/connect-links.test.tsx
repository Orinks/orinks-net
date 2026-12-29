// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ConnectGamePage } from "./ConnectGamePage";
import { GamesPage } from "./GamesPage";
import { HomePage } from "./HomePage";
import { WicketsPage } from "./WicketsPage";

vi.mock("@/components/RecentUpdates", () => ({ RecentUpdates: () => null }));
vi.mock("@/app/(en)/games/connect/connect-client", () => ({ ConnectGate: () => null }));
vi.mock("@/app/(en)/games/connect/providers", () => ({
  GamesProviders: ({ children }: { children: React.ReactNode }) => children,
}));

afterEach(cleanup);

describe("finding the Connect a game page", () => {
  test.each([
    ["home", HomePage],
    ["Games", GamesPage],
    ["Wicket's", WicketsPage],
  ])("the %s page links to it, in the page's language", (_name, Page) => {
    const { unmount } = render(<Page />);
    expect(screen.getByRole("link", { name: "Connect a game" })).toHaveAttribute("href", "/games/connect");
    unmount();
    render(<Page locale="es" />);
    expect(screen.getByRole("link", { name: "Conectar un juego" })).toHaveAttribute("href", "/es/games/connect");
  });

  test("it sends Freight Fate codes to their own page", () => {
    render(<ConnectGamePage code="" />);
    expect(screen.getByRole("link", { name: "Enter a Freight Fate code" })).toHaveAttribute("href", "/activate");
  });
});
