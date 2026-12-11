import { ForgotPasswordPage } from "@/components/pages/AccountPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Forgot password",
  alternates: languageAlternates("/forgot-password"),
};

export default function Page() {
  return <ForgotPasswordPage />;
}
