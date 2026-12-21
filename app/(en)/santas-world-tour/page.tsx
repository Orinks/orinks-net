import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { GameTrailer } from "@/components/GameTrailer";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { worldTour, worldTourRelease } from "@/lib/santas-world-tour-release";

function requirePreviewOrRelease() {
  if (!worldTourRelease && process.env.NODE_ENV !== "development") notFound();
}

export function generateMetadata(): Metadata {
  requirePreviewOrRelease();
  return {
    title: worldTour.title,
    description: worldTour.summary,
    ...(worldTourRelease
      ? { alternates: { canonical: worldTour.href } }
      : { robots: { index: false, follow: false } }),
  };
}

export default function SantaWorldTourPage() {
  requirePreviewOrRelease();
  return (
    <>
      <PageHeader title={worldTour.title} intro="One night, a whole world to visit, and a motorbike that can fly." />
      <Section>
        <p>It’s Christmas Eve in Auckland. The sleigh’s axle has snapped, and the elves have built Santa a flying motorbike. Follow Pip from one delivery to the next, and catch up with Grandma on Channel 3000.</p>
        <p>Read letters and solve delivery puzzles across 17 cities on different routes. Play by ear or with graphics, captions, and screen-reader and braille support.</p>
      </Section>
      <section aria-labelledby="download-heading" className="py-8" id="download">
        <h2 className="text-2xl font-bold text-ink" id="download-heading">
          Downloads
        </h2>
        {worldTourRelease ? (
          <>
            <p className="mt-2 text-slate-700">Free · Single-player · Version {worldTourRelease.version}</p>
            <ul className="mt-4 grid gap-4 p-0 md:grid-cols-3" role="list">
              {worldTourRelease.downloads.map((download) => (
                <li
                  className="flex list-none flex-col rounded-lg border border-line bg-white p-5"
                  key={download.id}
                >
                  <h3 className="text-lg font-bold text-ink">{download.label}</h3>
                  <p className="mt-1 text-sm font-medium text-slate-700">
                    {download.size} {download.format}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">{download.note}</p>
                  <div className="mt-4">
                    <ButtonLink href={download.href}>Download for {download.label}</ButtonLink>
                  </div>
                  <details className="mt-4 text-sm text-slate-700">
                    <summary className="cursor-pointer rounded-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-600 focus-visible:ring-offset-2">
                      SHA-256 checksum for {download.label}
                    </summary>
                    <p className="mt-2 break-all font-mono text-xs text-slate-800">{download.sha256}</p>
                    <p className="mt-2">
                      <a
                        className="font-semibold text-action underline hover:text-action-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
                        href={download.checksumHref}
                      >
                        Download {download.checksumFile}
                      </a>
                    </p>
                  </details>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-slate-700">
              <a
                className="font-semibold text-action underline hover:text-action-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
                href={worldTourRelease.releaseHref}
              >
                Release details on GitHub
              </a>
              {" · "}
              <a
                className="font-semibold text-action underline hover:text-action-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
                href="https://github.com/orinks-games/santas-world-tour/blob/4cf25ab29e13b0547ba16fd2b8728dc24710e442/CREDITS.md"
              >
                Game credits
              </a>
            </p>
          </>
        ) : (
          <p className="mt-2 text-slate-700">Downloads are awaiting release verification.</p>
        )}
      </section>
      {worldTourRelease && <GameTrailer id="santas-world-tour" />}
    </>
  );
}
