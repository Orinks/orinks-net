import type { Metadata } from "next";
import { DriverProfileView, parseAchievementCursor, profileMetadata } from "@/app/(en)/freight-fate/drivers/[driverId]/profile-view";
import { pageLocale } from "@/lib/i18n/route";

type Props = {
  params: Promise<{ lang: string; driverId: string }>;
  searchParams: Promise<{ before?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return profileMetadata((await params).driverId, "achievements", locale);
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await pageLocale(params);
  const achievementCursor = parseAchievementCursor((await searchParams).before);
  return <DriverProfileView achievementCursor={achievementCursor} driverId={(await params).driverId} locale={locale} section="achievements" />;
}
