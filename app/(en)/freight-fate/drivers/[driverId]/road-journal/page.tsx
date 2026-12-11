import type { Metadata } from "next";
import { DriverProfileView, parseJournalCursor, profileMetadata } from "../profile-view";

type Props = { params: Promise<{ driverId: string }>; searchParams: Promise<{ before?: string }> };

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  return profileMetadata((await params).driverId, "road-journal");
}

export default async function Page({ params, searchParams }: Props) {
  const { driverId } = await params;
  const cursor = parseJournalCursor((await searchParams).before);
  return <DriverProfileView cursor={cursor} driverId={driverId} section="road-journal" />;
}
