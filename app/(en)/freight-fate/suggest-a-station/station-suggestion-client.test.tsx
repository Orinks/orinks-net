// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const state = vi.hoisted(() => ({
  signedIn: false,
  driver: null as unknown,
  open: true as boolean | undefined,
  actions: {} as Record<string, (args: unknown) => Promise<unknown>>,
  turnstile: () => new Promise<void>(() => {}),
}));

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: state.signedIn }),
}));
vi.mock("convex/react", async () => {
  const { getFunctionName } = await import("convex/server");
  return {
    useQuery: (reference: Parameters<typeof getFunctionName>[0], args: unknown) => {
      if (args === "skip") return undefined;
      return getFunctionName(reference) === "freightFateStations:anonymousSuggestionsOpen" ? state.open : state.driver;
    },
    useAction: (reference: Parameters<typeof getFunctionName>[0]) =>
      state.actions[getFunctionName(reference)] ?? vi.fn(),
  };
});
vi.mock("@/components/AccountControls", () => ({ AccountControls: () => <button type="button">Sign in</button> }));
vi.mock("@/components/turnstile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/turnstile")>()),
  loadTurnstileScript: () => state.turnstile(),
}));

import { PageMessagesProvider } from "@/components/i18n/PageMessages";
import { REFUSALS, SUGGESTION_RECEIVED, SUGGESTION_RECEIVED_UNHEARD } from "@/convex/freightFateStationRules";
import { getMessages } from "@/lib/i18n/messages";
import englishStations from "@/messages/en/stations.json";
import { StationSuggestionClient } from "./station-suggestion-client";

beforeEach(() => {
  state.signedIn = false;
  state.driver = null;
  state.open = true;
  state.actions = {};
  state.turnstile = () => new Promise<void>(() => {});
});

afterEach(cleanup);

test("signed out, the form opens under a prompt for drivers to sign in", () => {
  render(<StationSuggestionClient siteKey="site-key" />);
  expect(screen.getByText("Have a driver? Sign in with its account first.")).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Human check" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send suggestion" })).toBeInTheDocument();
});

test("signed in without a driver, the prompt points at the setup page", () => {
  state.signedIn = true;
  render(<StationSuggestionClient siteKey="site-key" />);
  expect(screen.getByRole("link", { name: "Connect it on the online setup page" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send suggestion" })).toBeInTheDocument();
});

test("a signed-in driver gets the form with no human check", () => {
  state.signedIn = true;
  state.driver = { driverId: "road-star-1234" };
  render(<StationSuggestionClient siteKey="site-key" />);
  expect(screen.queryByRole("group", { name: "Human check" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send suggestion" })).toBeInTheDocument();
});

test("a broadcast station's state or province is one select, US states first, then Canada", () => {
  state.signedIn = true;
  state.driver = { driverId: "road-star-1234" };
  render(<StationSuggestionClient siteKey="site-key" />);
  fireEvent.click(screen.getByRole("radio", { name: "On AM or FM, and online" }));
  const select = screen.getByLabelText("State or province");
  expect(select).toBeRequired();
  const first = select.firstElementChild as HTMLOptionElement;
  expect(first.tagName).toBe("OPTION");
  expect(first).toHaveValue("");
  expect(first).toHaveTextContent("Choose a state or province");
  const groups = Array.from(select.querySelectorAll("optgroup"));
  expect(groups.map((group) => group.label)).toEqual(["United States", "Canada"]);
  expect(groups[0].querySelectorAll("option")).toHaveLength(52);
  expect(Array.from(groups[1].querySelectorAll("option")).map((option) => option.textContent)).toContain("Ontario");
  fireEvent.change(select, { target: { value: "QC" } });
  expect(select).toHaveValue("QC");
});

test("until the human check is configured, a visitor is asked to sign in", () => {
  state.open = false;
  render(<StationSuggestionClient siteKey="site-key" />);
  expect(screen.getByRole("heading", { name: "Sign in to suggest a station" })).toBeInTheDocument();
});

test("a playlist of several stations opens a picker held to the day's allowance", async () => {
  state.signedIn = true;
  state.driver = { driverId: "road-star-1234" };
  const stations = [
    { name: "Jazz FM", streamUrl: "http://a.example/jazz" },
    { name: "Rock FM", streamUrl: "http://a.example/rock" },
    { name: "", streamUrl: "http://a.example/talk" },
  ];
  const sendListed = vi.fn(async () => ({
    ok: true,
    results: [
      { name: "Jazz FM", streamUrl: "http://a.example/jazz", ok: true },
      { name: "", streamUrl: "http://a.example/talk", ok: false, reason: "duplicate_catalog" },
    ],
  }));
  state.actions = {
    "freightFateStationVetting:suggestStationSignedIn": async () => ({
      ok: false,
      reason: "stream_station_list",
      message: "That address is a list of several stations.",
      stations,
      remaining: 2,
    }),
    "freightFateStationVetting:suggestListedStationsSignedIn": sendListed,
  };
  render(<StationSuggestionClient siteKey="site-key" />);
  fireEvent.click(screen.getByRole("radio", { name: "Online only" }));
  // No name: a playlist of several stations has no one name to give.
  fireEvent.change(screen.getByLabelText("Stream address"), { target: { value: "http://a.example/list.m3u" } });
  fireEvent.click(screen.getByRole("button", { name: "Send suggestion" }));

  expect(await screen.findByRole("heading", { name: "Choose up to 2 of 3 stations" })).toBeInTheDocument();
  expect(screen.queryByLabelText(/Station name/)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Select all" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Send stations" }));
  expect(await screen.findByRole("link", { name: "Choose at least one station." })).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Jazz FM" })).toHaveAccessibleDescription(/Choose at least one station\./);

  fireEvent.click(screen.getByRole("checkbox", { name: "Jazz FM" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "http://a.example/talk" }));
  const rock = screen.getByRole("checkbox", { name: "Rock FM" });
  expect(rock).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(rock);
  expect(rock).not.toBeChecked();
  expect(screen.getByText("None left", { selector: "[aria-live]" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Send 2 stations" }));
  expect(await screen.findByRole("heading", { name: "1 of 2 stations sent" })).toBeInTheDocument();
  expect(sendListed).toHaveBeenCalledWith({ stations: [stations[0], stations[2]], genre: "", note: "" });
  expect(screen.getByText("Jazz FM: sent")).toBeInTheDocument();
  expect(screen.getByText("http://a.example/talk: already on the dial")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("heading", { name: "1 of 2 stations sent" }).parentElement).toHaveFocus());
});

test("the page's English copy of every server message matches what the server sends", () => {
  for (const [reason, message] of Object.entries(REFUSALS)) {
    expect(englishStations[`refusal.${reason}` as keyof typeof englishStations], reason).toBe(message);
  }
  expect(englishStations["sent.checked"]).toBe(SUGGESTION_RECEIVED);
  expect(englishStations["sent.unheard"]).toBe(SUGGESTION_RECEIVED_UNHEARD);
});

test("on a translated page, a refusal and the picker speak the page's language", async () => {
  state.signedIn = true;
  state.driver = { driverId: "road-star-1234" };
  let reply: unknown = { ok: false, reason: "duplicate_catalog", message: REFUSALS.duplicate_catalog };
  state.actions = { "freightFateStationVetting:suggestStationSignedIn": async () => reply };
  render(
    <PageMessagesProvider lang="ru" locale="ru" namespaces={{ stations: getMessages("ru", "stations") }}>
      <StationSuggestionClient siteKey="site-key" />
    </PageMessagesProvider>,
  );
  fireEvent.click(screen.getByRole("radio", { name: "Только в интернете" }));
  fireEvent.change(screen.getByLabelText("Название станции"), { target: { value: "Jazz FM" } });
  fireEvent.change(screen.getByLabelText("Адрес потока"), { target: { value: "http://a.example/jazz" } });
  fireEvent.click(screen.getByRole("button", { name: "Отправить предложение" }));
  expect(await screen.findByRole("link", { name: "Эта станция уже есть в игре." })).toBeInTheDocument();

  reply = {
    ok: false,
    reason: "stream_station_list",
    message: REFUSALS.stream_station_list,
    stations: Array.from({ length: 5 }, (_, index) => ({ name: `FM ${index}`, streamUrl: `http://a.example/${index}` })),
    remaining: 5,
  };
  fireEvent.click(screen.getByRole("button", { name: "Отправить предложение" }));
  // Five takes Russian's "many" form, which English has no key for.
  expect(await screen.findByRole("heading", { name: "Выберите до 5 из 5 станций" })).toBeInTheDocument();
});

test("when the human check cannot load, the form says so once, and a send says why it cannot go", async () => {
  state.turnstile = () => Promise.reject(new Error("blocked"));
  const send = vi.fn();
  state.actions = { "freightFateStationVetting:suggestStationAnonymous": send };
  render(<StationSuggestionClient siteKey="site-key" />);
  // A status region that is there from the start, so the line is announced.
  const notice = await screen.findByText(englishStations["humanCheck.broken"]);
  expect(notice).toHaveAttribute("role", "status");

  fireEvent.click(screen.getByRole("radio", { name: "Online only" }));
  fireEvent.change(screen.getByLabelText("Station name"), { target: { value: "Jazz FM" } });
  fireEvent.change(screen.getByLabelText("Stream address"), { target: { value: "http://a.example/jazz" } });
  fireEvent.click(screen.getByRole("button", { name: "Send suggestion" }));
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(englishStations["problem.humanCheckBroken"]);
  expect(alert).not.toHaveTextContent("checkbox");
  expect(send).not.toHaveBeenCalled();
});

test("a server reason the page has no line for is shown in English, marked as English", async () => {
  state.signedIn = true;
  state.driver = { driverId: "road-star-1234" };
  state.actions = {
    "freightFateStationVetting:suggestStationSignedIn": async () => ({
      ok: false,
      reason: "something_new",
      message: "A reason added on the server later.",
    }),
  };
  render(
    <PageMessagesProvider lang="ru" locale="ru" namespaces={{ stations: getMessages("ru", "stations") }}>
      <StationSuggestionClient />
    </PageMessagesProvider>,
  );
  fireEvent.click(screen.getByRole("radio", { name: "Только в интернете" }));
  fireEvent.change(screen.getByLabelText("Название станции"), { target: { value: "Jazz FM" } });
  fireEvent.change(screen.getByLabelText("Адрес потока"), { target: { value: "http://a.example/jazz" } });
  fireEvent.click(screen.getByRole("button", { name: "Отправить предложение" }));
  expect(await screen.findByText("A reason added on the server later.")).toHaveAttribute("lang", "en");
});
