import { ProjectsPage } from "@/components/pages/ProjectsPage";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Projects",
  alternates: languageAlternates("/projects"),
};

export default function Page() {
  return <ProjectsPage />;
}
