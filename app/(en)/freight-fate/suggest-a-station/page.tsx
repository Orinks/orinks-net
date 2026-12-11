import { FreightFateSuggestAStation } from "@/components/pages/FreightFateSuggestAStation";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: getTranslator("en", "stations")("meta.title"),
  alternates: languageAlternates("/freight-fate/suggest-a-station"),
};

export default function SuggestAStationPage() {
  return <FreightFateSuggestAStation />;
}
