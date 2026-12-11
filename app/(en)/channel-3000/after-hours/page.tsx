import { AfterHoursPage } from "@/components/pages/Channel3000Pages";
import { languageAlternates } from "@/lib/i18n/pages";
import text from "@/messages/en/after-hours.json";

export const metadata = {
  title: "After Hours",
  description: text["meta.description"],
  alternates: languageAlternates("/channel-3000/after-hours"),
};

export const dynamic = "force-static";

export default function Page() {
  return <AfterHoursPage />;
}
