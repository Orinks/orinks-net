import { anyApi } from "convex/server";
import { PageText } from "@/components/i18n/PageText";
import { PageHeader } from "@/components/PageHeader";
import { ProblemReportForm } from "@/components/ProblemReportForm";
import { getConvexClient } from "@/lib/convex";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/i18n/pages";

// The problem report a game opened in the browser: its logs are already with
// the site (convex/problemReports.ts); the player writes what happened here.

type Draft = {
  app: string;
  version: string;
  crashed: boolean;
  details?: { name: string; value: string }[];
  logs: { name: string; bytes: number }[];
};

async function draftFor(code: string): Promise<Draft | null> {
  if (!/^[0-9a-f]{40}$/.test(code)) return null;
  const client = getConvexClient();
  if (!client) return null;
  try {
    return (await client.query(anyApi.problemReports.peek, { code })) as Draft | null;
  } catch {
    return null;
  }
}

/** The report page for one code, in any language. */
export async function ReportPage({ code, locale = "en" }: { code: string; locale?: Locale }) {
  const t = getTranslator(locale, "report");
  const contactHref = localeHref(locale, "/contact").href;
  const draft = await draftFor(code);

  if (!draft) {
    return (
      <>
        <PageHeader showSiteName={false} title={t("heading")} />
        <section className="py-8">
          <p className="max-w-2xl text-slate-700">
            {t.rich("expired", {
              contact: (chunks) => (
                <a className="font-semibold text-action underline hover:no-underline" href={contactHref}>
                  {chunks}
                </a>
              ),
            })}
          </p>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader showSiteName={false} title={t("headingApp", { app: draft.app })} />
      {/* Not wrapped in <Section>: its `prose` styles would fight the form's
          own spacing and label typography. */}
      <section className="py-8">
        <PageText locale={locale} namespaces={["report"]}>
          <ProblemReportForm
            code={code}
            crashed={draft.crashed}
            details={draft.details ?? []}
            logs={draft.logs}
            version={draft.version}
          />
        </PageText>
      </section>
    </>
  );
}
