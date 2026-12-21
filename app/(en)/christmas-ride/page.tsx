import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  if (process.env.NODE_ENV !== "development") notFound();
  const { readFile } = await import("node:fs/promises");
  const { resolve } = await import("node:path");
  const title = await readFile(resolve(process.cwd(), "drafts/christmas-ride/title.txt"), "utf8");
  return { title: title.trim(), robots: { index: false, follow: false } };
}

export default async function Page() {
  if (process.env.NODE_ENV !== "development") notFound();

  // Keep the private files outside both the bundler's module graph and public/.
  // Read them from the checkout only when this route is rendered in development.
  const { readFile } = await import("node:fs/promises");
  const { resolve } = await import("node:path");
  const folder = resolve(process.cwd(), "drafts/christmas-ride");
  const [markup, css, player] = await Promise.all(
    ["landing.html", "landing.css", "player.js"].map((file) => readFile(resolve(folder, file), "utf8")),
  );
  return (
    <>
      <div className="ride" id="christmas-ride-draft">
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <div dangerouslySetInnerHTML={{ __html: markup }} />
      </div>
      <Script id="christmas-ride-player" strategy="afterInteractive">
        {player}
      </Script>
    </>
  );
}
