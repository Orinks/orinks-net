import { FreightFateCarriersPage } from "@/components/pages/FreightFateCarriers";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";

const t = getTranslator("en", "carriers");

export const metadata = {
  title: t("meta.title"),
  description: t("meta.description"),
  alternates: languageAlternates("/freight-fate/carriers"),
};

export default function Page() {
  return <FreightFateCarriersPage />;
}
