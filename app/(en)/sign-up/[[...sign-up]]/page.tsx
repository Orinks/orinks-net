import { SignUpPage } from "@/components/pages/AccountPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Create account",
  alternates: languageAlternates("/sign-up"),
};

export default function Page() {
  return <SignUpPage />;
}
