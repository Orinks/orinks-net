import type { Locale } from "@/lib/i18n/locales";
import { getMessages, type Namespace } from "@/lib/i18n/messages";
import type { ProjectPage } from "@/lib/site";

/**
 * A project page's text in the page's language. The English objects in
 * lib/site.ts read `<slug>.tagline`, `<slug>.summary`, `<slug>.status`,
 * `<slug>.audience`, `<slug>.maintainerNote` and `<slug>.feature.<n>` from a
 * message namespace (`slug` is the address without its slash); this reads
 * the same keys in `locale`. Link labels follow each link's `key`.
 */
export function localizeProject(locale: Locale, project: ProjectPage, namespace: Namespace = "projects"): ProjectPage {
  if (locale === "en") return project;
  const messages = getMessages(locale, namespace) as Record<string, string>;
  const slug = project.href.slice(1);
  const line = (field: string, english: string | undefined) =>
    english === undefined ? undefined : (messages[`${slug}.${field}`] ?? english);
  return {
    ...project,
    tagline: line("tagline", project.tagline)!,
    summary: line("summary", project.summary)!,
    status: line("status", project.status),
    audience: line("audience", project.audience),
    maintainerNote: line("maintainerNote", project.maintainerNote),
    features: project.features?.map((feature, index) => messages[`${slug}.feature.${index + 1}`] ?? feature),
    links: project.links.map((link) => (link.key ? { ...link, label: messages[link.key] ?? link.label } : link)),
  };
}
