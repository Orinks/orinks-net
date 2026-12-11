import { AppLanding } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Spectra",
  alternates: languageAlternates("/spectra"),
};

export default function Page() {
  return <AppLanding href="/spectra" />;
}
