import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { localizeProject } from "@/lib/project-pages";
import { projectSummaries } from "@/lib/site";

/** The projects page, in any language. */
export function ProjectsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "projects");
  return (
    <>
      <PageHeader title={t("page.title")} intro={t("page.intro")} />
      <div className="grid gap-4 py-8 md:grid-cols-2">
        {projectSummaries.map((english) => {
          const project = localizeProject(locale, english);
          const page = linkTo(locale, project.href, project.title);
          const downloads = linkTo(locale, project.downloadsHref ?? project.href, t("page.downloads"));
          return (
            <article className="rounded-lg border border-line bg-white p-5" key={project.href}>
              <h2 className="text-xl font-bold">
                <Link className="text-action hover:text-action-dark" href={page.href}>
                  {page.label}
                </Link>
              </h2>
              <p className="mt-2 leading-7 text-slate-700">{project.summary}</p>
              <p className="mt-4 text-sm font-semibold">
                <Link className="text-action hover:text-action-dark" href={downloads.href}>
                  {downloads.label}
                </Link>
              </p>
            </article>
          );
        })}
      </div>
    </>
  );
}
