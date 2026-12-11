import { SaltwakePage } from "@/components/pages/SaltwakePage";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Saltwake",
  alternates: languageAlternates("/saltwake"),
};

export default function Page() {
  return <SaltwakePage />;
}
