import type { Metadata } from "next";
import { DriverProfileView, profileMetadata } from "./profile-view";

type DriverPageProps = {
  params: Promise<{ driverId: string }>;
  searchParams: Promise<{ setup?: string }>;
};

export async function generateMetadata({ params }: Pick<DriverPageProps, "params">): Promise<Metadata> {
  return profileMetadata((await params).driverId, "overview");
}

export default async function FreightFateDriverPage({ params, searchParams }: DriverPageProps) {
  const { driverId } = await params;
  const query = await searchParams;
  return <DriverProfileView confirmed={query.setup === "confirmed"} driverId={driverId} section="overview" />;
}
