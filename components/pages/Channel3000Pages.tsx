import Link from "next/link";
import { ChannelPlayer } from "@/components/ChannelPlayer";
import { PageText } from "@/components/i18n/PageText";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { englishName } from "@/components/pages/WicketsPage";
import { audioPath as segmentAudio, cast as hoursCast, segments, sources as hoursSources } from "@/lib/after-hours";
import { transcripts } from "@/lib/after-hours-transcripts";
import { audioPath as songAudio, cast as songCast, songs, sources as songSources, triviaKeys } from "@/lib/grimatonics";
import { lyrics } from "@/lib/grimatonics-lyrics";
import { sentenceJoiner } from "@/lib/freight-fate-presence-text";
import { localeHref } from "@/lib/i18n/pages";
import type { Locale } from "@/lib/i18n/locales";
import { formatNumber, getTranslator, type MessageKey } from "@/lib/i18n/messages";
import { link, Note } from "@/app/(en)/channel-3000/_shared";

// Channel 3000's pages in any language. The recordings, their titles, the
// transcripts, the lyrics and the source titles stay English, marked lang="en".

type Props = { locale?: Locale };

function minutes(durations: string[]) {
  const seconds = durations.reduce((sum, d) => {
    const [m, s] = d.split(":").map(Number);
    return sum + m * 60 + s;
  }, 0);
  return Math.round(seconds / 60);
}

/** An MP3's size: as written in English, in the page's own digits elsewhere. */
function size(locale: Locale, megabytes: string) {
  return locale === "en" ? megabytes : formatNumber(locale, Number(megabytes));
}

/**
 * The quotations in a show note, tagged in the message files. <fr> and <de>
 * are French and German on every page. <q> is a quotation that is English in
 * the English note: on a translated page it is marked English when the
 * translation kept it in English, and left alone when it was translated.
 */
function quoteTags(locale: Locale, english: string) {
  const plain = english.replace(/<\/?[A-Za-z]+>/g, "");
  return {
    fr: (text: React.ReactNode) => <span lang="fr">{text}</span>,
    de: (text: React.ReactNode) => <span lang="de">{text}</span>,
    q: (text: React.ReactNode) =>
      locale !== "en" && typeof text === "string" && plain.includes(text) ? <span lang="en">{text}</span> : text,
  };
}

/** Only set on translated pages, so the English HTML stays as it was. */
const enLang = (locale: Locale) => (locale === "en" ? undefined : "en");

export function Channel3000Page({ locale = "en" }: Props) {
  const t = getTranslator(locale, "channel-3000");
  const name = englishName(locale);
  const hours = localeHref(locale, "/channel-3000/after-hours").href;
  const grim = localeHref(locale, "/channel-3000/grimatonics").href;
  return (
    <>
      <PageHeader title="Channel 3000" intro={t("intro")} />

      <Section title={name("After Hours")}>
        <p>
          {t("afterHours.body")}
          {sentenceJoiner(t.lang)}
          {t.plural("afterHours.length", segments.length, { minutes: minutes(segments.map((s) => s.duration)) })}
        </p>
        <p>
          <Link href={hours}>{t.rich("afterHours.listen", { name })}</Link>
        </p>
      </Section>

      <Section title={name("Grimatonics")}>
        <p>
          {t("grimatonics.body")}
          {sentenceJoiner(t.lang)}
          {t.plural("grimatonics.length", songs.length, { minutes: minutes(songs.map((s) => s.duration)) })}
        </p>
        <p>
          <Link href={grim}>{t.rich("grimatonics.listen", { name })}</Link>
        </p>
      </Section>
    </>
  );
}

/** The cast list, credits and sources at the foot of both show pages. */
function CastList({ locale, people }: { locale: Locale; people: { name: string; roles: string }[] }) {
  const t = getTranslator(locale, "channel-3000");
  return (
    <ul className="mt-4 space-y-2">
      {people.map((person) => (
        <li className="leading-7 text-slate-700" key={person.name}>
          {t.rich("castLine", {
              voice: (text) => (
                <span className="font-bold text-ink" lang={enLang(locale)}>
                  {text}
                </span>
              ),
            }, person)}
        </li>
      ))}
    </ul>
  );
}

function Sources({ locale, sources }: { locale: Locale; sources: { label: string; href: string }[] }) {
  const t = getTranslator(locale, "channel-3000");
  return (
    <>
      <h3 className="mt-6 text-xl font-bold text-ink">{t("sources")}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        {sources.map((s) => (
          <li key={s.href} lang={enLang(locale)}>
            <a className={link} href={s.href}>
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function hubLink(locale: Locale) {
  return function Hub(text: React.ReactNode) {
    return (
      <Link className={link} href={localeHref(locale, "/channel-3000").href}>
        {text}
      </Link>
    );
  };
}

const outside = (href: string) =>
  function Outside(text: React.ReactNode) {
    return (
      <a className={link} href={href}>
        {text}
      </a>
    );
  };

export function AfterHoursPage({ locale = "en" }: Props) {
  const hub = getTranslator(locale, "channel-3000");
  const t = getTranslator(locale, "after-hours");
  const line = (key: string) => t(key as MessageKey<"after-hours">);
  const english = getTranslator("en", "after-hours");
  const note = (key: string) =>
    t.rich(key as MessageKey<"after-hours">, quoteTags(locale, english(key as MessageKey<"after-hours">)));
  const title = englishName(locale);
  return (
    <>
      <PageHeader title="After Hours" intro={t.rich("intro", { hub: hubLink(locale) })} />

      <section className="border-b border-line py-8">
        <h2 className="mb-4 text-2xl font-bold text-ink">{hub("player")}</h2>
        <PageText locale={locale} namespaces={["channel-3000"]}>
          <ChannelPlayer
            autoLabel={t("autoLabel")}
            id="after-hours"
            songs={segments.map(({ slug, title }) => ({ slug, title, src: segmentAudio(slug) }))}
          />
        </PageText>
      </section>

      <section className="py-8">
        <h2 className="text-2xl font-bold text-ink">{t("runningOrder")}</h2>
        <div className="mt-6 space-y-6">
          {segments.map((segment, i) => (
            <article className="rounded-lg border border-line bg-white p-5" key={segment.slug}>
              <h3 className="scroll-mt-4 text-xl font-bold text-ink" id={segment.slug} tabIndex={-1}>
                {i + 1}. {title(segment.title)}
              </h3>
              <p className="mt-1 text-slate-700">
                {t("line", { tv: line(`${segment.slug}.tv`), duration: segment.duration })}
              </p>
              <div className="mt-4 grid gap-4">
                <Note title={t("note.story")}>{note(`${segment.slug}.story`)}</Note>
                <Note title={t("note.music")}>{note(`${segment.slug}.music`)}</Note>
                <Note title={t("note.cast")}>{note(`${segment.slug}.cast`)}</Note>
                <Note title={t("note.transcript")}>
                  <details>
                    <summary className="cursor-pointer font-semibold text-action">
                      {t.rich("showTranscript", { title }, { title: segment.title })}
                    </summary>
                    {transcripts[segment.slug].map((text, l) => (
                      <p className="mt-3 whitespace-pre-line" key={l} lang={enLang(locale)}>
                        {text}
                      </p>
                    ))}
                  </details>
                </Note>
              </div>
              <p className="mt-4">
                <a className={link} download href={segmentAudio(segment.slug)}>
                  {hub.rich("download", { title }, { title: segment.title, size: size(locale, segment.megabytes) })}
                </a>
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-line py-8">
        <h2 className="text-2xl font-bold text-ink">{hub("cast")}</h2>
        <CastList locale={locale} people={hoursCast.map((c) => ({ name: c.voice, roles: line(c.key) }))} />
      </section>

      <section className="border-t border-line py-8">
        <h2 className="text-2xl font-bold text-ink">{hub("credits")}</h2>
        <div className="mt-2 max-w-3xl space-y-3 leading-7 text-slate-700">
          <p>
            {t.rich("credits.1", {
              studio: outside("https://github.com/masonasons/SingingVoiceStudio"),
              able: outside("https://ableplayer.github.io/ableplayer/"),
            })}
          </p>
          <p>{t("credits.2")}</p>
        </div>
        <Sources locale={locale} sources={hoursSources} />
      </section>
    </>
  );
}

export function GrimatonicsPage({ locale = "en" }: Props) {
  const hub = getTranslator(locale, "channel-3000");
  const t = getTranslator(locale, "grimatonics");
  const line = (key: string) => t(key as MessageKey<"grimatonics">);
  const english = getTranslator("en", "grimatonics");
  const note = (key: string) =>
    t.rich(key as MessageKey<"grimatonics">, quoteTags(locale, english(key as MessageKey<"grimatonics">)));
  const title = englishName(locale);
  return (
    <>
      <PageHeader title="Grimatonics" intro={t.rich("intro", { hub: hubLink(locale) })} />

      <section className="border-b border-line py-8">
        <h2 className="mb-4 text-2xl font-bold text-ink">{hub("player")}</h2>
        <PageText locale={locale} namespaces={["channel-3000"]}>
          <ChannelPlayer
            autoLabel={t("autoLabel")}
            id="grimatonics"
            songs={songs.map(({ slug, title }) => ({ slug, title, src: songAudio(slug) }))}
          />
        </PageText>
      </section>

      <section className="py-8">
        <h2 className="text-2xl font-bold text-ink">{t("songs")}</h2>
        <p className="mt-2 max-w-3xl leading-7 text-slate-700">{t("songs.intro")}</p>
        <div className="mt-6 space-y-6">
          {songs.map((song, i) => (
            <article className="rounded-lg border border-line bg-white p-5" key={song.slug}>
              <h3 className="scroll-mt-4 text-xl font-bold text-ink" id={song.slug} tabIndex={-1}>
                {i + 1}. {title(song.title)}
              </h3>
              <p className="mt-1 text-slate-700">
                {t("line", {
                  tagline: line(`${song.slug}.tagline`),
                  origin: line(`${song.slug}.origin`),
                  duration: song.duration,
                })}
              </p>
              <div className="mt-4 grid gap-4">
                <Note title={t("note.tune")}>{note(`${song.slug}.tune`)}</Note>
                <Note title={t("note.onRecord")}>{note(`${song.slug}.onRecord`)}</Note>
                <Note title={t("note.folklore")}>{note(`${song.slug}.folklore`)}</Note>
                <Note title={t("note.modern")}>{note(`${song.slug}.modern`)}</Note>
                <Note title={t("note.trivia")}>
                  <ul className="list-disc space-y-1 pl-6">
                    {triviaKeys(song.slug).map((key) => (
                      <li key={key}>{note(key)}</li>
                    ))}
                  </ul>
                </Note>
                <Note title={t("note.singers")}>{note(`${song.slug}.singers`)}</Note>
                <Note title={t("note.lyrics")}>
                  <details>
                    <summary className="cursor-pointer font-semibold text-action">
                      {t.rich("showLyrics", { title }, { title: song.title })}
                    </summary>
                    {lyrics[song.slug].map((verse, v) =>
                      typeof verse === "string" ? (
                        <p className="mt-3 whitespace-pre-line" key={v} lang={enLang(locale)}>
                          {verse}
                        </p>
                      ) : (
                        <p className="mt-3 whitespace-pre-line" key={v} lang={verse.lang}>
                          {verse.text}
                        </p>
                      ),
                    )}
                  </details>
                </Note>
              </div>
              <p className="mt-4">
                <a className={link} download href={songAudio(song.slug)}>
                  {hub.rich("download", { title }, { title: song.title, size: size(locale, song.megabytes) })}
                </a>
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-line py-8">
        <h2 className="text-2xl font-bold text-ink">{hub("cast")}</h2>
        <p className="mt-2 max-w-3xl leading-7 text-slate-700">{t("cast.intro")}</p>
        <CastList locale={locale} people={songCast.map((c) => ({ name: c.singer, roles: line(c.key) }))} />
      </section>

      <section className="border-t border-line py-8">
        <h2 className="text-2xl font-bold text-ink">{hub("credits")}</h2>
        <div className="mt-2 max-w-3xl space-y-3 leading-7 text-slate-700">
          <p>{t.rich("credits.1", { robatonics: outside("https://l-works.net/robatonics/") })}</p>
          <p>
            {t.rich("credits.2", {
              vw: outside("https://github.com/masonasons/vocalwriter"),
              able: outside("https://ableplayer.github.io/ableplayer/"),
            })}
          </p>
          <p>{t.rich("credits.3", { r: title })}</p>
        </div>
        <Sources locale={locale} sources={songSources} />
      </section>
    </>
  );
}
