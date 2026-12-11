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
    // Next's Metadata type and vinext's differ only in where null is allowed.
    const head = { ...metadata, metadataBase: new URL("https://orinks.net") } as Parameters<typeof renderMetadataToHtml>[0];
    const html = renderMetadataToHtml(head, "/freight-fate/news");
    expect(html).toContain("<title>The Mile Marker, issue 7</title>");
    expect(html).toContain('type="application/rss+xml"');
    expect(html).toContain("/freight-fate/news/feed.xml");
  });
});
