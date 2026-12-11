import { AppLanding } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "AccessiClock",
  alternates: languageAlternates("/accessiclock"),
};

export default function Page() {
  return <AppLanding href="/accessiclock" />;
}
