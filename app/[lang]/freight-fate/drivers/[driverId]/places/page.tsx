import type { Metadata } from "next";
import { DriverProfileView, profileMetadata } from "@/app/(en)/freight-fate/drivers/[driverId]/profile-view";
import { pageLocale } from "@/lib/i18n/route";

type Props = { params: Promise<{ lang: string; driverId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await pageLocale(params);
  return profileMetadata((await params).driverId, "places", locale);
}

export default async function Page({ params }: Props) {
  const locale = await pageLocale(params);
  return <DriverProfileView driverId={(await params).driverId} locale={locale} section="places" />;
}
