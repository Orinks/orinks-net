import type { Metadata } from "next";
import { DriverProfileView, profileMetadata } from "@/app/(en)/freight-fate/drivers/[driverId]/profile-view";
import { pageLocale } from "@/lib/i18n/route";

type Props = {
  params: Promise<{ lang: string; driverId: string }>;
  searchParams: Promise<{ setup?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return profileMetadata((await params).driverId, "overview", locale);
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await pageLocale(params);
  const query = await searchParams;
  return <DriverProfileView confirmed={query.setup === "confirmed"} driverId={(await params).driverId} locale={locale} section="overview" />;
}
