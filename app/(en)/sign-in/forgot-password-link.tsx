"use client";

import Link from "next/link";
import { usePageT } from "@/components/i18n/PageMessages";
import { forgotPasswordHref } from "@/lib/account-hrefs";
import english from "@/messages/en/account.json";
import { useReturnPath } from "@/lib/use-return-path";

export function SignInForgotPasswordLink() {
  const t = usePageT("account", english);
  const returnPath = useReturnPath();

  return (
    <p className="mb-6">
      <Link
        className="font-semibold text-action underline hover:text-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600"
        href={forgotPasswordHref(returnPath)}
      >
        {t("signIn.forgot")}
      </Link>
    </p>
  );
}
