import { DispatchPage } from "@/components/pages/DispatchPage";
import { languageAlternates } from "@/lib/i18n/pages";
import { freightFateDispatch as project } from "@/lib/site";

export const metadata = {
  title: project.title,
  description: project.summary,
  alternates: languageAlternates("/freight-fate-dispatch"),
};

export default function Page() {
  return <DispatchPage />;
}
