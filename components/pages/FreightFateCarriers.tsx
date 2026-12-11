import type { ReactNode } from "react";
import Link from "next/link";
import { FreightFateHashFocus } from "@/components/FreightFateHashFocus";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import {
  FREIGHT_FATE_BUY_IN_LEVEL,
  FREIGHT_FATE_CARRIERS,
  FREIGHT_FATE_COMPANY_PAY,
  FREIGHT_FATE_COURSE_ONLY_TRAINING,
  FREIGHT_FATE_COURSE_ONLY_TRAINING_KEYS,
  FREIGHT_FATE_FLEET_TIERS,
  FREIGHT_FATE_OWNER_OPERATOR_START_CARRIERS,
  FREIGHT_FATE_SPONSORED_TRAINING,
  freightFateCarrierHref,
  type FreightFateCarrier,
} from "@/lib/freight-fate-carriers";
import { linkTo } from "@/lib/i18n/links";
import { langTag, type Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";

// The carrier list and each carrier's page, in any language. Figures come
// from the game's export (lib/freight-fate-carriers.ts); the game's own words
// in it (descriptions, dispatch, freight, fleet tiers, credentials) are
// translated in the `carrier-words` namespace, written from the game's
// translations by scripts/i18n-carrier-words.mjs.

type Words = {
  locale: Locale;
  t: Translator<"carriers">;
  game: Translator<"carrier-words">;
};

function wordsFor(locale: Locale): Words {
  return { locale, t: getTranslator(locale, "carriers"), game: getTranslator(locale, "carrier-words") };
}

const percent = (share: number) => Math.round(share * 100);

/** "a, b, and c" in the page's language. English keeps the site's own list. */
function list(locale: Locale, items: readonly string[]) {
  if (locale === "en") {
    if (items.length < 2) return items.join("");
    return `${items.slice(0, -1).join(", ")}${items.length > 2 ? "," : ""} and ${items.at(-1)}`;
  }
  return new Intl.ListFormat(langTag(locale), { style: "long", type: "conjunction" }).format(items);
}

function capitalized(locale: Locale, text: string) {
  return text.charAt(0).toLocaleUpperCase(langTag(locale)) + text.slice(1);
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function dispatchOf({ locale, game }: Words, carrier: FreightFateCarrier) {
  return locale === "en" ? carrier.dispatch : game(`carrier.${carrier.key}.dispatch` as never);
}

function perMile({ t, locale }: Words, value: number) {
  if (value < 1) return t.plural("value.centsPerMile", Math.round(value * 100));
  const count = new Intl.NumberFormat(langTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return t.plural("value.dollarsPerMile", value, { count });
}

function carrierLink(locale: Locale, carrier: FreightFateCarrier) {
  return linkTo(locale, freightFateCarrierHref(carrier.key), carrier.name);
}

function PayNote({ t }: Words) {
  return <p>{t.rich("payNote", { pay: (text) => <a href="#pay">{text}</a> })}</p>;
}

/** The comparison table of every carrier. */
export function FreightFateCarriersPage({ locale = "en" }: { locale?: Locale }) {
  const words = wordsFor(locale);
  const { t } = words;
  return (
    <>
      <PageHeader title={t("list.title")} intro={t("list.intro")} />

      <Section title={t("list.compare")}>
        <div aria-labelledby="carrier-table-caption" className="overflow-x-auto" role="region" tabIndex={0}>
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <caption className="mb-2 text-left font-semibold" id="carrier-table-caption">
              {t("table.caption")}
            </caption>
            <thead>
              <tr className="border-b border-line-strong">
                <th className="py-2 pr-4" scope="col">{t("table.carrier")}</th>
                <th className="py-2 pr-4" scope="col">{t("table.payShare")}</th>
                <th className="py-2 pr-4" scope="col">{t("table.minPerMile")}</th>
                <th className="py-2 pr-4" scope="col">{t("table.stopPay")}</th>
                <th className="py-2 pr-4" scope="col">{t("table.onTimeBonus")}</th>
                <th className="py-2" scope="col">{t("table.dispatch")}</th>
              </tr>
            </thead>
            <tbody>
              {FREIGHT_FATE_CARRIERS.map((carrier) => {
                const link = carrierLink(locale, carrier);
                return (
                  <tr className="border-b border-line align-top" key={carrier.key}>
                    <th className="py-2 pr-4 font-semibold" scope="row">
                      <Link className="text-action underline" href={link.href}>
                        {carrier.name}
                      </Link>
                    </th>
                    <td className="py-2 pr-4">{t.plural("value.percent", percent(carrier.pay.payShare))}</td>
                    <td className="py-2 pr-4">{perMile(words, carrier.pay.minPerMile)}</td>
                    <td className="py-2 pr-4">{t.plural("value.stopPay", carrier.pay.stopPay)}</td>
                    <td className="py-2 pr-4">{t.plural("value.percent", percent(carrier.pay.onTimeBonusShare))}</td>
                    <td className="py-2">{capitalized(locale, dispatchOf(words, carrier))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PayNote {...words} />
      </Section>

      <CarrierBenefits {...words} />
    </>
  );
}

/** One carrier's wage plan and dispatch, then what every carrier gives. */
export function FreightFateCarrierPage({ carrier, locale = "en" }: { carrier: FreightFateCarrier; locale?: Locale }) {
  const words = wordsFor(locale);
  const { t, game } = words;
  const compare = linkTo(locale, "/freight-fate/carriers", t("carrier.compareLink"));
  const description = locale === "en" ? carrier.description : game(`carrier.${carrier.key}.description` as never);
  const freight = carrier.favoredFreight.map((item) =>
    locale === "en" ? item : game(`freight.${slug(item)}` as never),
  );
  const facts: Array<[string, string]> = [
    [t("table.payShare"), t.plural("value.shareOfEachLoad", percent(carrier.pay.payShare))],
    [t("table.minPerMile"), perMile(words, carrier.pay.minPerMile)],
    [t("table.stopPay"), t.plural("value.stopPay", carrier.pay.stopPay)],
    [t("table.onTimeBonus"), t.plural("value.shareOfTheLoad", percent(carrier.pay.onTimeBonusShare))],
  ];
  return (
    <>
      <FreightFateHashFocus />
      <PageHeader title={carrier.name} intro={description} />
      <p className="mt-6">
        <Link className="font-semibold text-action underline" href={compare.href}>
          {compare.label}
        </Link>
      </p>

      <Section title={t("carrier.wagePlan")}>
        <PayNote {...words} />
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div className="min-w-0" key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title={t("table.dispatch")}>
        <p>{t("carrier.dispatch", { dispatch: capitalized(locale, dispatchOf(words, carrier)) })}</p>
        {freight.length > 0 ? <p>{t("carrier.favors", { freight: list(locale, freight) })}</p> : null}
        <p>{t("carrier.homeTerminal", { city: carrier.suggestedHomeTerminal })}</p>
      </Section>

      <CarrierBenefits {...words} />
    </>
  );
}

// The fragment sits on the heading, which takes focus, so a link from a
// profile to #equipment lands a screen reader on the heading it names.
function AnchoredSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="py-8">
      <h2 className="mb-4 scroll-mt-6 text-2xl font-bold text-ink" id={id} tabIndex={-1}>{title}</h2>
      <div className="prose prose-slate max-w-none prose-a:text-action prose-a:font-semibold prose-li:my-1">
        {children}
      </div>
    </section>
  );
}

/** A level's sponsored courses. English names the kind once ("refrigerated
 * and hazmat certificates"); other languages list each course's full name. */
function sponsoredCourses({ locale, game }: Words, group: (typeof FREIGHT_FATE_SPONSORED_TRAINING)[number]) {
  if (locale === "en") {
    return `${list(locale, group.labels)} ${group.labels.length > 1 ? `${group.tier}s` : group.tier}`;
  }
  return list(locale, group.keys.map((key) => game(`credential.${key}` as never)));
}

function courseOnly({ locale, game }: Words) {
  if (locale === "en") {
    return capitalized(locale, list(locale, FREIGHT_FATE_COURSE_ONLY_TRAINING));
  }
  return list(locale, FREIGHT_FATE_COURSE_ONLY_TRAINING_KEYS.map((key) => game(`credential.${key}` as never)));
}

/** What every carrier gives its company drivers, the same on every carrier page. */
function CarrierBenefits(words: Words) {
  const { t, game, locale } = words;
  return (
    <>
      <AnchoredSection id="pay" title={t("pay.title")}>
        <p>{t("pay.body")}</p>
        <p>{t.plural("pay.reputation", percent(FREIGHT_FATE_COMPANY_PAY.reputationBonusMaxShare))}</p>
        <p>{t.plural("pay.reposition", percent(FREIGHT_FATE_COMPANY_PAY.assignedRepositionPayFraction))}</p>
      </AnchoredSection>

      <AnchoredSection id="covered" title={t("covered.title")}>
        <p>{t("covered.body")}</p>
      </AnchoredSection>

      <AnchoredSection id="equipment" title={t("equipment.title")}>
        <p>{t("equipment.intro")}</p>
        <ul>
          {FREIGHT_FATE_FLEET_TIERS.map((tier) => (
            <li key={tier.label}>
              {t("equipment.tier", {
                level: tier.minLevel,
                tier: locale === "en" ? tier.label : game(`fleet.${tier.minLevel}` as never),
              })}
            </li>
          ))}
        </ul>
        <p>{t("equipment.held")}</p>
      </AnchoredSection>

      <AnchoredSection id="training" title={t("training.title")}>
        <p>{t("training.intro")}</p>
        <ul>
          {FREIGHT_FATE_SPONSORED_TRAINING.map((group) => (
            <li key={`${group.level}-${group.tier}`}>
              {t("training.level", { level: group.level, credentials: sponsoredCourses(words, group) })}
            </li>
          ))}
        </ul>
        <p>{t("training.early")}</p>
        {FREIGHT_FATE_COURSE_ONLY_TRAINING.length > 0 ? (
          <p>{t("training.courseOnly", { credentials: courseOnly(words) })}</p>
        ) : null}
      </AnchoredSection>

      <AnchoredSection id="owner-operator" title={t("ownerOperator.title")}>
        <p>{t("ownerOperator.buyIn", { level: FREIGHT_FATE_BUY_IN_LEVEL })}</p>
        {FREIGHT_FATE_OWNER_OPERATOR_START_CARRIERS.length > 0 ? (
          <p>{t("ownerOperator.dayOne", { carriers: list(locale, FREIGHT_FATE_OWNER_OPERATOR_START_CARRIERS) })}</p>
        ) : null}
      </AnchoredSection>
    </>
  );
}
