import { AboutPage } from "@/components/pages/SitePages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "About",
  alternates: languageAlternates("/about"),
};

export default function Page() {
  return <AboutPage />;
}
