import type { Metadata } from "next";
import { ProjectsPage } from "@/components/pages/ProjectsPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "projects");
  return {
    title: t("page.title"),
    alternates: languageAlternates("/projects"),
  };
}

export default async function Page({ params }: PageProps) {
  return <ProjectsPage locale={await pageLocale(params)} />;
}
