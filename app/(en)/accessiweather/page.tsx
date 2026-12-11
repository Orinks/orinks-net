import { AppLanding } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "AccessiWeather",
  alternates: languageAlternates("/accessiweather"),
};

export default function Page() {
  return <AppLanding href="/accessiweather" />;
}
