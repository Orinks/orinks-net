import { worldTourMedia } from "@/lib/santas-world-tour-release";

const trailers = {
  "santas-world-tour": {
    title: "Santa’s World Tour",
    src: worldTourMedia.trailer,
    audio: worldTourMedia.trailerAudio,
    transcriptHref: worldTourMedia.trailerTranscript,
  },
  "primeplay-tv": {
    title: "PrimePlay TV",
    duration: 18,
    src: "https://spawnfile.io/dev/magic-assets/v5/values/26e81a57dbe0f61e26749903affcb28554c92d80c2ee4323e9b1fbf0a2147c6a.mp4",
    transcript: (
      <>
        <p>Brass music plays. Confetti falls around a grinning television holding a microphone.</p>
        <p><strong>Announcer</strong> “Eight channels. Thirty-eight games. And tonight, you’re the contestant!”</p>
        <p>The channel guide opens. A DJ holds up a record on Deep Cuts.</p>
        <p><strong>Announcer</strong> “Name that tune.”</p>
        <p>A bell rings. “Row Your Boat” earns a point. Two cyclists race side by side in Breakaway.</p>
        <p><strong>Announcer</strong> “Outride the pack, or risk your last heart at the card table.”</p>
        <p>A bride holds a card in Hearts Under Glass. The player chooses blackjack. A chef tosses a pizza in Kitchen Rush.</p>
        <p><strong>Announcer</strong> “Play by ear. Solo or with friends. PrimePlay TV.”</p>
        <p>The audience cheers as the smiling television returns.</p>
        <p><strong>Announcer</strong> “You’re on!”</p>
      </>
    ),
  },
  saltwake: {
    title: "Saltwake",
    duration: 33,
    src: "https://spawnfile.io/dev/magic-assets/v5/values/99c3022bb2f3f49565d938561bc0ea4128b3105bcccdf77e3d0e7ece1ffb2444.mp4",
    transcript: (
      <>
        <p>A bell rings. Waves break against a quay at sunrise. Odessa looks down at you.</p>
        <p><strong>Odessa</strong> “That one’s breathing. Shame. I just paid for the funeral flowers.”</p>
        <p>The music builds. A hand holds up a brass key.</p>
        <p><strong>Odessa</strong> “Tideborn. That’s what we call the ones the sea gives back.”</p>
        <p>Boats race past a beach. The game shows a racing course, then a storm crossing.</p>
        <p><strong>Cass Veyle</strong> “Two boats, one course, no excuses.”</p>
        <p><strong>Narrator</strong> “The lifeboat is waiting at the edge of the rip, where it is safe. You are not.”</p>
        <p>Lightning flashes over towering waves. Drums pound. Nereus peers through his glasses.</p>
        <p><strong>Nereus</strong> “What is the worst thing this sea is carrying?”</p>
        <p>A broken ship lies in the surf. A ferry emerges from the mist.</p>
        <p><strong>Odessa</strong> “A boat like that doesn’t haunt, Tideborn. She waits.”</p>
        <p><strong>Narrator</strong> “The water keeps score.”</p>
        <p>A bell rings again. The title card reads “Saltwake. Play free on Spawn.”</p>
      </>
    ),
  },
};

export function GameTrailer({ id }: { id: keyof typeof trailers }) {
  const trailer = trailers[id];
  const { title, src } = trailer;
  const hasCaptionTrack = "transcript" in trailer;
  const heading = `${title} trailer${"duration" in trailer ? ` (${trailer.duration} seconds)` : ""}`;
  return (
    <section className="mx-auto my-8 max-w-3xl">
      <h2 id="trailer" className="mb-4 text-2xl font-bold">{heading}</h2>
      <video
        aria-labelledby="trailer"
        className="aspect-video w-full rounded-xl bg-black"
        controls
        playsInline
        preload="none"
        poster={hasCaptionTrack ? `/game-previews/${id}-trailer.jpg` : undefined}
        src={src}
        width={1280}
        height={720}
      >
        {hasCaptionTrack && <track kind="captions" srcLang="en" label="English" src={`/game-previews/${id}.vtt`} />}
      </video>
      {hasCaptionTrack ? <details className="mt-3">
        <summary className="w-fit cursor-pointer py-1 font-semibold text-sky-800 underline">Trailer transcript</summary>
        <div className="mt-3 space-y-3 leading-7">
          {trailer.transcript}
        </div>
      </details> : (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          <a className="font-semibold text-action underline" href={trailer.audio}>Trailer audio (MP3)</a>
          <a className="font-semibold text-action underline" href={trailer.transcriptHref}>Trailer transcript</a>
        </div>
      )}
    </section>
  );
}
