import { Channel3000Page } from "@/components/pages/Channel3000Pages";
import { languageAlternates } from "@/lib/i18n/pages";
import text from "@/messages/en/channel-3000.json";

export const metadata = {
  title: "Channel 3000",
  description: text["meta.description"],
  alternates: languageAlternates("/channel-3000"),
};

export const dynamic = "force-static";

export default function Page() {
  return <Channel3000Page />;
}
