// Whether a request comes from a crawler or other automated client rather
// than a person's browser, judged by its User-Agent.
//
// The footer visit counter uses this so search engines rendering every page
// in every language are not counted as visits. A browser always sends a
// User-Agent, so a missing one is treated as automated. This only catches
// clients that name themselves; it is a counter filter, not a defence.
const automatedAgent = new RegExp(
  [
    // Search engines, AI and SEO crawlers: Googlebot, bingbot, AhrefsBot,
    // GPTBot, ClaudeBot, Applebot, Baiduspider, Bytespider and the like.
    "bot\\b",
    "crawl",
    "spider",
    "slurp",
    "mediapartners-google",
    "google-inspectiontool",
    "meta-externalagent",
    "facebookexternalhit",
    // Headless browsers and page testers.
    "headless",
    "lighthouse",
    "pagespeed",
    "phantomjs",
    // Scripts and HTTP libraries.
    "^curl/",
    "^wget/",
    "python-requests",
    "python-urllib",
    "aiohttp",
    "node-fetch",
    "undici",
    "axios/",
    "go-http-client",
    "okhttp",
    "^java/",
  ].join("|"),
  "i",
);

export function isAutomatedUserAgent(userAgent: string | null | undefined): boolean {
  const agent = userAgent?.trim();
  if (!agent) return true;
  return automatedAgent.test(agent);
}

export function isAutomatedRequest(request: Request): boolean {
  return isAutomatedUserAgent(request.headers.get("user-agent"));
}
