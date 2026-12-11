import { DeleteAccountPage } from "@/components/pages/AccountPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = { title: "Delete your account", alternates: languageAlternates("/account/delete") };

export default function Page() {
  return <DeleteAccountPage />;
}
