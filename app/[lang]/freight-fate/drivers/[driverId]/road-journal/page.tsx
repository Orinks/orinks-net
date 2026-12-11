import type { Metadata } from "next";
import { DriverProfileView, parseJournalCursor, profileMetadata } from "@/app/(en)/freight-fate/drivers/[driverId]/profile-view";
import { pageLocale } from "@/lib/i18n/route";

type Props = {
  params: Promise<{ lang: string; driverId: string }>;
  searchParams: Promise<{ before?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return profileMetadata((await params).driverId, "road-journal", locale);
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await pageLocale(params);
  const cursor = parseJournalCursor((await searchParams).before);
  return <DriverProfileView cursor={cursor} driverId={(await params).driverId} locale={locale} section="road-journal" />;
}
