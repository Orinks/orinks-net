import type { Metadata } from "next";
import { DriverProfileView, parseAchievementCursor, profileMetadata } from "../profile-view";

type Props = {
  params: Promise<{ driverId: string }>;
  searchParams: Promise<{ before?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  return profileMetadata((await params).driverId, "achievements");
}

export default async function Page({ params, searchParams }: Props) {
  const achievementCursor = parseAchievementCursor((await searchParams).before);
  return <DriverProfileView
    achievementCursor={achievementCursor}
    driverId={(await params).driverId}
    section="achievements"
  />;
}
