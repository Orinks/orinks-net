import { describe, expect, it, vi } from "vitest";
import { renderMetadataToHtml } from "vinext/shims/metadata";

vi.mock("@/lib/freight-fate-paper-page", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/freight-fate-paper-page")>()),
  readPaperEdition: vi.fn(async () => ({ ok: true, value: { issue: 7 } })),
}));

import { paperMetadata } from "./paper-route";

describe("paper head", () => {
  // The news pages render per request, so vinext streams their head as HTML.
  // Before the fix that render threw and the pages shipped with no title.
  it("renders as HTML with its title and feed link", async () => {
    const metadata = await paperMetadata();
    const html = renderMetadataToHtml({ ...metadata, metadataBase: new URL("https://orinks.net") }, "/freight-fate/news");
    expect(html).toContain("<title>The Mile Marker, issue 7</title>");
    expect(html).toContain('type="application/rss+xml"');
    expect(html).toContain("/freight-fate/news/feed.xml");
  });
});
