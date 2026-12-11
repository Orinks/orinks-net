import { ActivateGate } from "@/app/(en)/activate/activate-client";
import { FreightFateOnlineProviders } from "@/app/(en)/freight-fate/online/providers";
import { PageHeader } from "@/components/PageHeader";
import { PageText } from "@/components/i18n/PageText";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/**
 * Where a player types the code Freight Fate gives them, in any language.
 * `code` comes from the address (?code=), read on the server so the field
 * arrives filled on first paint.
 */
export function ActivatePage({ code, locale = "en" }: { code: string; locale?: Locale }) {
  const t = getTranslator(locale, "online");
  return (
    <div className="space-y-8">
      <PageHeader title={t("meta.activateTitle")} intro={t("activate.intro")} />

      <PageText locale={locale} namespaces={["online"]}>
        <FreightFateOnlineProviders>
          <ActivateGate initialCode={code} />
        </FreightFateOnlineProviders>
      </PageText>
    </div>
  );
}
