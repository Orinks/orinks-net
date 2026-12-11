import { notFound } from "next/navigation";
import { isTranslatedLocale, type TranslatedLocale } from "@/lib/i18n/locales";

/**
 * The language of a page under app/[lang]/, or a 404 for any other first
 * segment (/xx/freight-fate). Every page there calls this. The 404 is thrown
 * by the page, not the layout, so it renders inside the site's own header
 * and footer, in English, like any other missing page.
 */
export async function pageLocale(params: Promise<{ lang: string }>): Promise<TranslatedLocale> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) notFound();
  return lang;
}
