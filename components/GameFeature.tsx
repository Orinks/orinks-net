import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/i18n/locales";
import { linkTo } from "@/lib/i18n/links";

const games = {
  "primeplay-tv": {
    title: "PrimePlay TV",
    name: "PrimePlay TV",
    href: "/primeplay-tv",
    theme: "bg-[#241443]",
    accent: "text-[#ffcf4a]",
    action: "bg-[#ffcf4a] hover:bg-[#ffe597]",
    hook: "Eight channels, 38 games. On Channel 8, you’re up against Kit and Bo. One click over, a phone rings. A ferry captain whispers, “Don’t trust the light.”",
    teaser: "Answer a midnight call, coach a runner or take the quiz podium. Eight channels, 38 games.",
    clip: "Clyde’s warm-up question",
    duration: 20,
    transcript: "A studio audience cheers over a swing band. Clyde says, “Welcome to PrimePlay TV! I’m Clyde. Here, you play the shows. Which one do you use to change channels? One, a remote. Two, a toaster.” A bass note slides down. “The toaster makes breakfast. We need the remote!”",
    heading: "Tonight’s lineup",
    items: [
      ["08 · Studio games", "Take on Kit and Bo or team up. Vote for the next show, keep the sponsors happy and make it to the midnight question."],
      ["10 · Trackside", "Coach a runner to the finish, or try Breakaway. Spend your four energy points to ride 20 miles in five legs."],
      ["15 · Hearts Under Glass", "Play blackjack or five-card draw. Pick a charm each season and last five seasons for a shot at taking the house from Rose."],
    ],
    tip: "Try Clyde’s practice round, then press G for the channel guide. On a live channel, N starts its premiere. For a night off, press W on Channel 8 to watch highlights.",
  },
  saltwake: {
    title: "Saltwake on the web",
    name: "Saltwake",
    href: "/saltwake/web",
    theme: "bg-[#072c3b]",
    accent: "text-[#7ce8d9]",
    action: "bg-[#7ce8d9] hover:bg-[#acf9ef]",
    hook: "You wash up at Greywater Quay with a brass key and no memory. The woman who finds you has already paid for your funeral flowers.",
    teaser: "A brass key in your pocket. A town under water. Race, dive and tow survivors home across four reaches.",
    clip: "the opening scene",
    duration: 24,
    transcript: "Music plays softly. The narrator says, “You wake with your cheek on wet shingle and the tide combing your hair. Below a sea wall the colour of old knives. Gulls are discussing you. Somewhere above, a winch complains. A bell knocks twice against a mast. And a woman’s voice says, not unkindly…” A woman replies, “That one’s breathing. Shame. I just paid for the funeral flowers.”",
    heading: "How far do you push this tide?",
    items: [
      ["Pick a heading", "Race from buoy to buoy, dive a wreck or tow a stranger home. A beacon up ahead means a chance to repair your hull."],
      ["Risk the haul", "Beat the warden and decide whether to press on into the next reach. Turn back and trade your salvage for pearls. If you wreck, you keep half."],
      ["Go back to the Brinehouse", "Talk to Nereus between voyages. What you did at sea changes the conversations back on shore as you piece together the story of a missing ferry."],
    ],
    tip: "Choose Wash ashore to begin. At the quay, Practice lets you try any of the seven contests without risking your voyage. Press Q to save and return to the title.",
  },
};

type Game = keyof typeof games;

export function gameMetadata(id: Game) {
  const game = games[id];
  const title = game.title;
  const description = game.teaser;
  return {
    title, description, alternates: { canonical: game.href },
    openGraph: { title, description, url: game.href, images: [`/game-previews/${id}.png`] },
  };
}

export function GameSpotlights({ locale }: { locale: Locale }) {
  return (
    <div className="grid gap-4 py-4 md:grid-cols-2">
      {Object.entries(games).map(([id, game]) => {
        const target = linkTo(locale, game.href, game.title);
        return (
          <Link key={id} href={target.href} className={`group flex items-center rounded-xl px-5 py-4 text-white ${game.theme}`}>
            <div>
              <span className={`text-xl font-bold underline group-hover:decoration-2 ${game.accent}`}>{target.label}</span>
              {locale === "en" && <span className="mt-2 block leading-6">{game.teaser}</span>}
            </div>
            <Image alt="" src={`/game-previews/${id}.svg`} width={480} height={380} className="ml-auto w-1/3 shrink-0" />
          </Link>
        );
      })}
    </div>
  );
}

export function GameFeature({ id }: { id: Game }) {
  const game = games[id];
  const other = games[id === "saltwake" ? "primeplay-tv" : "saltwake"];
  return (
    <>
      <div className={`grid items-center gap-4 rounded-2xl p-6 text-white md:grid-cols-[1.2fr_1fr] md:p-10 ${game.theme}`}>
        <div>
          <h1 className="text-balance text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">{game.title}</h1>
          <p className="my-6 max-w-prose text-lg leading-8">{game.hook}</p>
          <a className={`inline-block rounded-lg px-3 py-3 text-base sm:px-5 sm:text-lg font-bold text-slate-950 focus-visible:outline-white ${game.action}`}
            href={`https://www.spawn.co/@orinks/${id}`}>Play {game.name} on Spawn</a>
        </div>
        <Image alt="" src={`/game-previews/${id}.svg`} width={480} height={380} priority
          className="mx-auto w-full max-w-[13rem] md:max-w-md" />
      </div>
      <section className="my-6 grid items-start gap-3 rounded-xl border border-line bg-white p-5 md:grid-cols-2">
        <h2 id="preview" className="text-xl font-bold">Preview {game.clip} ({game.duration} seconds)</h2>
        <div className="min-w-0">
          <audio controls preload="metadata" aria-labelledby="preview" className="w-full" src={`/game-previews/${id}.mp3`} />
          <details className="mt-3">
            <summary className="w-fit cursor-pointer py-1 font-semibold text-sky-800 underline">Preview transcript</summary>
            <p className="mt-2 leading-7">{game.transcript}</p>
          </details>
        </div>
      </section>
      <h2 className="mb-4 mt-9 text-3xl font-bold">{game.heading}</h2>
      <ul className="grid gap-6 md:grid-cols-3">
        {game.items.map(([title, body]) => (
          <li key={title} className="border-t-2 border-line pt-4">
            <h3 className="text-xl font-bold">{title}</h3>
            <p className="mt-2 leading-7 text-slate-700">{body}</p>
          </li>
        ))}
      </ul>
      <div className="prose mt-8 max-w-prose">
        <h2>Getting started</h2>
        <p>{game.tip}</p>
        {id === "saltwake" && <p><Link href="/saltwake">Saltwake for Windows, macOS and Linux</Link></p>}
        <p>More on Spawn · <Link href={other.href}>{other.title}</Link></p>
      </div>
    </>
  );
}
