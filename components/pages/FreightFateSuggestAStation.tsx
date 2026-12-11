import { FreightFateOnlineProviders } from "@/app/(en)/freight-fate/online/providers";
import { StationSuggestionClient } from "@/app/(en)/freight-fate/suggest-a-station/station-suggestion-client";
import { PageHeader } from "@/components/PageHeader";
import { PageText } from "@/components/i18n/PageText";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** The station suggestion page, in any language. */
export function FreightFateSuggestAStation({ locale = "en" }: { locale?: Locale }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const t = getTranslator(locale, "stations");

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      {/* Not wrapped in <Section>: its prose styles would fight the form's own
          spacing, the same call the contact page makes. */}
      <section className="py-8">
        <PageText locale={locale} namespaces={["stations"]}>
          <FreightFateOnlineProviders>
            <StationSuggestionClient siteKey={siteKey} />
          </FreightFateOnlineProviders>
        </PageText>
      </section>
    </>
  );
}
