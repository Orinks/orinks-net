import type { Metadata } from "next";
import { DriverProfileView, profileMetadata } from "../profile-view";

type Props = { params: Promise<{ driverId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return profileMetadata((await params).driverId, "places");
}

export default async function Page({ params }: Props) {
  return <DriverProfileView driverId={(await params).driverId} section="places" />;
}
