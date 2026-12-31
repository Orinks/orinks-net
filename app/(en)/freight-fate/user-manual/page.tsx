import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { betaManual, betaManualSource } from "@/lib/freight-fate-manual";
import { renderMarkdown } from "@/lib/github";
import { addManualHeadingIds } from "@/lib/manual-headings";

export const metadata = {
  title: "Freight Fate Player Manual",
};

export default async function UserManualPage() {
  const manualMarkdown = await getManualMarkdown();
  const body = stripTitle(manualMarkdown);
  const rendered = await renderMarkdown(body, "Freight-Fate");
  const manualHtml = rendered && body ? addManualHeadingIds(rendered, body) : null;

  return (
    <>
      <PageHeader
        title="Freight Fate Player Manual"
        intro="How to play, from your first delivery to traffic, radio, settings, and career choices."
      />
      <div className="my-6 flex flex-wrap gap-4">
        <ButtonLink href={betaManual} variant="secondary">
          Read the Player Manual on GitHub
        </ButtonLink>
      </div>
      <Section>
        {manualHtml ? (
          <div dangerouslySetInnerHTML={{ __html: manualHtml }} />
        ) : (
          <p>
            The manual could not load. Use the link above to read it on GitHub.
          </p>
        )}
      </Section>
    </>
  );
}

async function getManualMarkdown() {
  const response = await fetch(betaManualSource, {
    next: { revalidate: 900 },
  }).catch(() => null);

  if (!response?.ok) {
    return null;
  }

  return response.text();
}

function stripTitle(markdown: string | null) {
  return markdown?.replace(/^# Freight Fate Player Manual\s*/u, "") ?? null;
}
