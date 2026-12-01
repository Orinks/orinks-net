import { describe, expect, test } from "vitest";
import { answerPresencePost, type PresenceUpdateArgs } from "./freightFateRequest";

async function postPresence(body: Record<string, unknown>) {
  const calls: PresenceUpdateArgs[] = [];
  const response = await answerPresencePost(
    new Request("https://example.test/freight-fate/presence", {
      method: "POST",
      headers: { authorization: `Bearer ${"t".repeat(32)}`, "content-type": "application/json" },
      body: JSON.stringify({ driverId: "driver-12345", activity: "Driving", detail: "reefer", ...body }),
    }),
    async (args) => {
      calls.push(args);
      return { ok: true, cleared: false };
    },
  );
  expect(response.status).toBe(200);
  expect(calls).toHaveLength(1);
  return calls[0];
}

describe("answerPresencePost alive", () => {
  test("the literal true reaches the mutation", async () => {
    expect((await postPresence({ alive: true })).alive).toBe(true);
  });

  test.each([
    ["a string", { alive: "true" }],
    ["a number", { alive: 1 }],
    ["false", { alive: false }],
    ["a missing field", {}],
  ])("%s reaches the mutation without the key", async (_label, body) => {
    expect("alive" in (await postPresence(body))).toBe(false);
  });
});
