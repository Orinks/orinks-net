import { SignInPage } from "@/components/pages/AccountPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Sign in",
  alternates: languageAlternates("/sign-in"),
};

export default function Page() {
  return <SignInPage />;
}
