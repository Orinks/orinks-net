import type { Metadata } from "next";
import { ReportPage } from "@/components/pages/ReportPage";

type ReportPageProps = { params: Promise<{ code: string }> };

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Report a problem",
  robots: { index: false, follow: false },
};

export default async function Page({ params }: ReportPageProps) {
  return <ReportPage code={(await params).code} />;
}
