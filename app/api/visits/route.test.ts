import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  increment: vi.fn(),
}));

vi.mock("@/lib/convex", () => ({
  getVisitCount: mocks.get,
  incrementVisitCount: mocks.increment,
}));

import { GET, POST } from "./route";

const firefox = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0";
const googlebotRenderer =
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.6778.204 Safari/537.36";

function visit(userAgent?: string) {
  return new Request("https://orinks.net/api/visits", {
    method: "POST",
    headers: userAgent ? { "user-agent": userAgent } : {},
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("/api/visits", () => {
  test("GET is CDN cacheable for a short time", async () => {
    mocks.get.mockResolvedValue({ lifetime: 10, today: 2 });
    const response = await GET();

    expect(response.headers.get("vercel-cdn-cache-control")).toBe("max-age=60, stale-while-revalidate=60");
    expect(await response.json()).toEqual({ lifetime: 10, today: 2, durable: true });
  });

  test("GET errors are not given cache headers", async () => {
    mocks.get.mockResolvedValue(null);
    const response = await GET();

    expect(response.status).toBe(503);
    expect(response.headers.get("vercel-cdn-cache-control")).toBeNull();
  });

  test("POST is never cached", async () => {
    mocks.increment.mockResolvedValue({ lifetime: 11, today: 3 });
    const response = await POST(visit(firefox));

    expect(response.headers.get("vercel-cdn-cache-control")).toBeNull();
    expect(mocks.increment).toHaveBeenCalledTimes(1);
  });

  test("POST from a crawler returns the counts without counting it", async () => {
    mocks.get.mockResolvedValue({ lifetime: 10, today: 2 });
    const response = await POST(visit(googlebotRenderer));

    expect(mocks.increment).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({ lifetime: 10, today: 2, durable: true });
  });

  test("POST with no user agent is not counted", async () => {
    mocks.get.mockResolvedValue({ lifetime: 10, today: 2 });
    await POST(visit());

    expect(mocks.increment).not.toHaveBeenCalled();
  });
});
