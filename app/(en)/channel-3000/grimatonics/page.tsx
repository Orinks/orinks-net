import { GrimatonicsPage } from "@/components/pages/Channel3000Pages";
import { languageAlternates } from "@/lib/i18n/pages";
import text from "@/messages/en/grimatonics.json";

export const metadata = {
  title: "Grimatonics",
  description: text["meta.description"],
  alternates: languageAlternates("/channel-3000/grimatonics"),
};

export const dynamic = "force-static";

export default function Page() {
  return <GrimatonicsPage />;
}
