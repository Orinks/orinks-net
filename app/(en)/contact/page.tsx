import { ContactPage } from "@/components/pages/ContactPage";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Contact",
  alternates: languageAlternates("/contact"),
};

export default function Page() {
  return <ContactPage />;
}
