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
        <div className="mt-5" id="download">
          {worldTourRelease ? (
            <>
              <ButtonLink href={worldTourRelease.href}>Download for Windows x64</ButtonLink>
              <p>Free · Single-player · Version 1.0.0 · {worldTourRelease.size} ZIP. macOS and Linux builds are planned.</p>
              <p><a href={worldTourRelease.releaseHref}>Release details</a>{" · "}
                <a href="https://github.com/orinks-games/santas-world-tour/blob/4cf25ab29e13b0547ba16fd2b8728dc24710e442/CREDITS.md">Game credits</a>
              </p>
            </>
          ) : <p>The Windows download is awaiting release verification.</p>}
        </div>
      </Section>
      {worldTourRelease && <GameTrailer id="santas-world-tour" />}
    </>
  );
}
