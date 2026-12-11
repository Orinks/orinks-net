import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import { TRANSLATED_LOCALES, isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { site } from "@/lib/site";
import "../globals.css";

// The root layout of the eleven translations (/es, /fr ... /vi). English
// pages keep their addresses under app/(en)/. Only these prefixes exist:
// any other first segment that is not an English page is a 404, thrown by
// the page (pageLocale) so it renders inside this layout, in English. Not
// `dynamicParams = false`: that answered a bare "Not Found" with no page.

export function generateStaticParams() {
  return TRANSLATED_LOCALES.map((lang) => ({ lang }));
}

type LayoutProps = Readonly<{ children: ReactNode; params: Promise<{ lang: string }> }>;

export async function generateMetadata({ params }: Pick<LayoutProps, "params">): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "common");
  return {
    metadataBase: new URL(site.url),
    title: {
      default: site.name,
      template: `%s - ${site.name}`,
    },
    description: t("site.description"),
  };
}

export default async function TranslatedRootLayout({ children, params }: LayoutProps) {
  const { lang } = await params;
  return <SiteShell locale={isTranslatedLocale(lang) ? lang : "en"}>{children}</SiteShell>;
}
