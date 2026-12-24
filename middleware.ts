import { clerkMiddleware } from "@clerk/nextjs/server";

// Clerk is client-only on this site: no page or API route calls `auth()` on
// the server, and every page stays publicly reachable. Sign-in state comes
// from the Clerk browser SDK through ClerkProvider, which does not need this
// middleware.
//
// It runs only on the account pages, where it keeps the session cookie fresh
// on a full page load. It must not run site-wide: Clerk adds request headers
// to every response it touches, and the Worker treats any middleware request
// header override as uncacheable. Site-wide, that turned every page into a
// per-request render with `private, no-store` and skipped the ISR cache, even
// pages marked static or `revalidate`.
//
// A route that ever needs `auth()` on the server has to be added here.
//
// The translated copies of these pages (/es/sign-in) are listed too, with
// the eleven language prefixes written out: the matcher has to be a literal
// for the build to read it. Keep the list in step with lib/i18n/locales.ts
// (middleware.test.ts checks). A pattern the build cannot compile makes the
// middleware run on every page, so test any change to these lines.
export default clerkMiddleware();

export const config = {
  matcher: [
    "/sign-in/:path*",
    "/sign-up/:path*",
    "/forgot-password/:path*",
    "/activate/:path*",
    "/games/connect/:path*",
    "/games/testers/:path*",
    "/games/moderation/:path*",
    "/studio-bridge/:path*",
    "/freight-fate/online/setup/:path*",
    "/freight-fate/suggest-a-station/:path*",
    "/:lang(es|fr|de|pt-br|it|ru|pl|zh-cn|ja|tr|vi)/sign-in/:path*",
    "/:lang(es|fr|de|pt-br|it|ru|pl|zh-cn|ja|tr|vi)/sign-up/:path*",
    "/:lang(es|fr|de|pt-br|it|ru|pl|zh-cn|ja|tr|vi)/forgot-password/:path*",
    "/:lang(es|fr|de|pt-br|it|ru|pl|zh-cn|ja|tr|vi)/activate/:path*",
    "/:lang(es|fr|de|pt-br|it|ru|pl|zh-cn|ja|tr|vi)/games/connect/:path*",
    "/:lang(es|fr|de|pt-br|it|ru|pl|zh-cn|ja|tr|vi)/freight-fate/online/setup/:path*",
  ],
};
