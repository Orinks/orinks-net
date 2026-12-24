import { PageHeader } from "@/components/PageHeader";
import { StudioBridgeGate } from "./bridge-client";

export const metadata = {
  title: "Studio Bridge",
  // The address can hold a link that connects a computer.
  referrer: "no-referrer",
};

export default async function StudioBridgePage({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  return (
    <div className="space-y-8">
      <PageHeader
        intro="Lets Claude, ChatGPT and other AI apps make, test and play Hearken games on your computer."
        title="Studio Bridge"
      />
      <StudioBridgeGate link={typeof link === "string" ? link : ""} />
    </div>
  );
}
