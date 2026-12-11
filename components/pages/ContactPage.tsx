import { ContactForm } from "@/components/ContactForm";
import { PageText } from "@/components/i18n/PageText";
import { PageHeader } from "@/components/PageHeader";
import { CONTACT_EMAIL } from "@/lib/contact";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** The contact page, in any language. */
export function ContactPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "contact");
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  return (
    <>
      <PageHeader title={t("heading")} />
      {/* Not wrapped in <Section>: its `prose` styles would fight the form's
          own spacing and label typography. */}
      <section className="py-8">
        {siteKey ? (
          <PageText locale={locale} namespaces={["contact"]}>
            <ContactForm siteKey={siteKey} />
          </PageText>
        ) : (
          <p className="max-w-2xl text-slate-700">
            {t.rich(
              "notSwitchedOn",
              {
                mail: (chunks) => (
                  <a className="font-semibold text-action underline" href={`mailto:${CONTACT_EMAIL}`}>
                    {chunks}
                  </a>
                ),
              },
              { email: CONTACT_EMAIL },
            )}
          </p>
        )}
      </section>
    </>
  );
}
