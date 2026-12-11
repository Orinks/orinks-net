import { AppLanding } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "PortkeyDrop",
  alternates: languageAlternates("/portkeydrop"),
};

export default function Page() {
  return <AppLanding href="/portkeydrop" />;
}
