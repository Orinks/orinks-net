import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { coverArt, worldTourIntro, worldTourStory } from "@/drafts/christmas-ride/landing";
import "@/drafts/christmas-ride/landing.css";
import { worldTour, worldTourMedia, worldTourRelease } from "@/lib/santas-world-tour-release";
import { WorldTourMediaControls } from "./media-controls";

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
    <div className="ride" id="santas-world-tour">
      <header className="ride-cover">
        <div className="ride-title">
          <h1>{worldTour.title}</h1>
          <p className="ride-lede">One night. A whole world to visit. And a sleigh with two wheels.</p>
          <p className="ride-platform">A free single-player game for Windows x64. macOS and Linux builds are planned.</p>
          <div className="ride-links">
            {worldTourRelease && <a className="ride-primary" href="#download">Download for Windows</a>}
            {worldTourRelease && <a href="#preview-title">Hear the game</a>}
            <a href="#transcript-title">Read the gameplay transcript</a>
          </div>
        </div>
        <div dangerouslySetInnerHTML={{ __html: coverArt }} />
      </header>
      <div className="ride-content">
        <section className="ride-listen ride-download" aria-labelledby="download">
          <h2 id="download" tabIndex={-1}>Windows download</h2>
          {worldTourRelease ? (
            <>
              <p className="ride-meta">Stable release 1.0.0 · Windows x64 ZIP · {worldTourRelease.size}</p>
              <p><a href={worldTourRelease.href}>Download Santa’s World Tour 1.0.0 for Windows x64</a></p>
              <p>Extract the entire ZIP and open <code>christmas-ride.exe</code> from the extracted folder. If you use a screen reader, start it first.</p>
              <p>Choose <strong>New game</strong> for your first tour. Press <kbd>F1</kbd> for help with the current screen and your active bindings.</p>
              <p><a href="https://github.com/orinks-games/santas-world-tour/blob/4cf25ab29e13b0547ba16fd2b8728dc24710e442/PLAYER.md">Read the spoiler-free player guide</a> for keyboard and controller controls, captions, screen-reader output, and braille.</p>
              <details>
                <summary>Release details and SHA-256 checksum</summary>
                <p><a href={worldTourRelease.releaseHref}>View release 1.0.0 on GitHub</a></p>
                <p><code>{worldTourRelease.sha256}</code></p>
              </details>
            </>
          ) : <p>The Windows download and media are awaiting release verification.</p>}
        </section>
        <div className="ride-intro">
          <section className="ride-listen" aria-labelledby="preview-title">
            <h2 id="preview-title" tabIndex={-1}>Gameplay preview</h2>
            <p className="ride-meta">Eight snippets in 94 seconds, including a few puzzle clues.</p>
            {worldTourRelease && (
              <>
                <audio controls preload="metadata" id="ride-audio" aria-labelledby="preview-title" src={worldTourMedia.gameplay} />
                <p id="ride-status" role="status" />
                <details className="ride-trailer">
                  <summary>Watch the 73-second gameplay trailer</summary>
                  <video controls preload="none" playsInline aria-label="Santa’s World Tour gameplay trailer" src={worldTourMedia.trailer} />
                  <p>Footage and audio from Santa’s World Tour. Captions are built into the video.</p>
                  <audio controls preload="none" aria-label="Santa’s World Tour trailer audio" src={worldTourMedia.trailerAudio} />
                  <p><a href={worldTourMedia.trailerTranscript}>Read the trailer transcript</a></p>
                </details>
              </>
            )}
          </section>
          <div dangerouslySetInnerHTML={{ __html: worldTourIntro }} />
        </div>
        <div dangerouslySetInnerHTML={{ __html: worldTourStory }} />
        <p className="ride-credits"><a href="https://github.com/orinks-games/santas-world-tour/blob/4cf25ab29e13b0547ba16fd2b8728dc24710e442/CREDITS.md">Read the game’s credits and licensing notices</a></p>
        {worldTourRelease && <WorldTourMediaControls />}
      </div>
    </div>
  );
}
