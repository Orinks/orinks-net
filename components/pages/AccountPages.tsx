import { SignIn, SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { DeleteAccountClient } from "@/app/(en)/account/delete/delete-account-client";
import { ForgotPasswordForm } from "@/app/(en)/forgot-password/forgot-password-form";
import { SignInForgotPasswordLink } from "@/app/(en)/sign-in/forgot-password-link";
import { PageHeader } from "@/components/PageHeader";
import { PageText } from "@/components/i18n/PageText";
import { SIGN_IN_PATH, SIGN_UP_PATH, accountPath } from "@/lib/account-hrefs";
import { clerkLocalizationFor } from "@/lib/clerk-localization";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** The account deletion page, in any language. */
export function DeleteAccountPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "account");
  return (
    <div className="space-y-8">
      <PageHeader title={t("delete.title")} />
      <PageText locale={locale} namespaces={["account"]}>
        <DeleteAccountClient />
      </PageText>
    </div>
  );
}

// Shown by Clerk until its form script has loaded; the Suspense fallback
// alone never appears, because SignIn and SignUp do not suspend.
function Loading({ text }: { text: string }) {
  return <p className="text-slate-700">{text}</p>;
}

/**
 * The sign-in page, in any language. Clerk's form takes the page's language
 * from the localization the root layout hands ClerkProvider. With no
 * redirect_url in the address, a finished sign-in goes to the home page in
 * the same language.
 */
export function SignInPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "account");
  const loading = <Loading text={t("signIn.loading")} />;
  return (
    <>
      <PageHeader title={t("signIn.title")} />
      <section className="py-8">
        <PageText locale={locale} namespaces={["account"]}>
          <SignInForgotPasswordLink />
        </PageText>
        <Suspense fallback={loading}>
          <SignIn
            fallback={loading}
            path={accountPath(locale, SIGN_IN_PATH)}
            routing="path"
            signUpUrl={accountPath(locale, SIGN_UP_PATH)}
            {...(locale === "en" ? {} : { fallbackRedirectUrl: homePath(locale) })}
          />
        </Suspense>
      </section>
    </>
  );
}

/** The create account page, in any language. */
export function SignUpPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "account");
  const loading = <Loading text={t("signUp.loading")} />;
  return (
    <>
      <PageHeader title={t("signUp.title")} />
      <section className="py-8">
        <ul className="mb-6 max-w-2xl list-disc space-y-1 pl-5 text-slate-700">
          <li>{t("signUp.note1")}</li>
          <li>{t("signUp.note2")}</li>
          <li>{t("signUp.note3")}</li>
        </ul>
        <Suspense fallback={loading}>
          <SignUp
            fallback={loading}
            path={accountPath(locale, SIGN_UP_PATH)}
            routing="path"
            signInUrl={accountPath(locale, SIGN_IN_PATH)}
            {...(locale === "en" ? {} : { fallbackRedirectUrl: homePath(locale) })}
          />
        </Suspense>
      </section>
    </>
  );
}

/** The forgot password page, in any language. */
export function ForgotPasswordPage({ locale = "en" }: { locale?: Locale }) {
  if (locale === "en") return <ForgotPasswordForm />;
  // Clerk's own translation of its API errors, which arrive in English.
  const errors = clerkLocalizationFor(locale).unstable__errors ?? {};
  const clerkErrors = Object.fromEntries(
    Object.entries(errors).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
  return (
    <PageText locale={locale} namespaces={["account"]}>
      <ForgotPasswordForm clerkErrors={clerkErrors} home={homePath(locale)} />
    </PageText>
  );
}

function homePath(locale: Locale) {
  return locale === "en" ? "/" : `/${locale}`;
}
