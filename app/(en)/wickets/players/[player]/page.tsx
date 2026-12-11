import type { Metadata } from "next";
import { WicketsPlayerPage, playerMetadata } from "@/components/pages/WicketsPlayerPage";

// Read per request: scores change as they are posted.
export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ player: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return playerMetadata((await params).player);
}

export default async function Page({ params }: PageProps) {
  return <WicketsPlayerPage raw={(await params).player} />;
}
