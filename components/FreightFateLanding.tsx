import Image from "next/image";
import { Section } from "@/components/Section";
import { PAPER_NAME } from "@/lib/freight-fate-paper-page";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import type { ProjectPage } from "@/lib/site";

type FreightFateLandingProps = {
  project: ProjectPage;
  locale?: Locale;
};

type FreightFatePitchProps = FreightFateLandingProps & {
  /** The paper's link, when an edition is published. */
  paperLink?: { href: string; label: string } | null;
};


function RoadFrame({ locale, scene }: { locale: Locale; scene: "day" | "whitby" }) {
  const t = getTranslator(locale, "freight-fate");
  return (
    <figure className="min-w-0">
      <Image
        src={`/freight-fate/${scene}.webp`}
        width={1800}
        height={1280}
        alt={t(scene === "day" ? "day.alt" : "whitby.alt")}
        priority={scene === "whitby"}
        unoptimized
        className="w-full rounded-md"
      />
      <figcaption className="mt-2 text-sm leading-6">
        {t(scene === "day" ? "day.caption" : "whitby.caption")}
      </figcaption>
    </figure>
  );
}

export function FreightFateIntro({ project, locale = "en" }: FreightFateLandingProps) {
  const t = getTranslator(locale, "freight-fate");
  const downloads = linkTo(locale, "/freight-fate/downloads", t("downloads"));
  const manual = linkTo(locale, "/freight-fate/user-manual", t("manual"));
  return (
    <header className="grid items-center gap-7 rounded-lg border-t-4 border-amber-400 bg-slate-900 p-5 text-white sm:p-8 lg:grid-cols-[5fr_6fr]">
      <div className="min-w-0">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl" tabIndex={-1}>{project.title}</h1>
        <p className="mt-4 max-w-prose text-lg leading-8">{t("summary")}</p>
        <div className="mt-6 flex flex-wrap items-center gap-5">
          <a className="rounded-md bg-amber-400 px-5 py-3 font-bold text-slate-950 hover:bg-amber-300 focus-visible:ring-4 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-slate-900" href={downloads.href}>
            {downloads.label}
          </a>
          <a className="py-2 font-semibold underline underline-offset-4 focus-visible:ring-4 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-slate-900" href={manual.href}>
            {manual.label}
          </a>
        </div>
        <p className="mt-4 text-slate-200">{t("platforms")}</p>
      </div>
      <RoadFrame locale={locale} scene="whitby" />
    </header>
  );
}

/** Keep the game overview ahead of the variable-length live board. */
export function FreightFatePitch({ project, paperLink, locale = "en" }: FreightFatePitchProps) {
  const t = getTranslator(locale, "freight-fate");
  const paper = paperLink ? linkTo(locale, paperLink.href, t("links.paper", { paper: PAPER_NAME })) : null;
  return (
    <>
      <div className="grid items-center gap-x-10 border-b border-line py-6 lg:grid-cols-2">
        <div>
          <Section title={t("driving.title")}>
            <p>{t("driving.body")}</p>
            <p>{t("driving.assists")}</p>
          </Section>

          <Section title={t("career.title")}>
            <p>{t("career.body")}</p>
          </Section>

          <Section title={t("radio.title")}>
            <p>{t("career.radio")}</p>
          </Section>
        </div>
        <div className="text-slate-700"><RoadFrame locale={locale} scene="day" /></div>
      </div>
      <Section title={t("community.title")}>
        <ul>
          {paper ? <li><a href={paper.href}>{paper.label}</a></li> : null}
          {project.links.map((link) => {
            const label = link.key ? t(link.key as Parameters<typeof t>[0]) : link.label;
            const target = linkTo(locale, link.href, label);
            return (
              <li key={link.href}>
                <a href={target.href}>{target.label}</a>
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}
