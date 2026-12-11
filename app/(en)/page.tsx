import { HomePage } from "@/components/pages/HomePage";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  alternates: languageAlternates("/"),
};

export default function Page() {
  return <HomePage />;
}
