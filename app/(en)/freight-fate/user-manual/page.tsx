import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { betaManual, betaManualSource, stableManual } from "@/lib/freight-fate-manual";
import { renderMarkdown } from "@/lib/github";
import { addManualHeadingIds } from "@/lib/manual-headings";

export const metadata = {
  title: "Freight Fate 2.0 beta player manual",
};

export default async function UserManualPage() {
  const manualMarkdown = await getManualMarkdown();
  const body = stripTitle(manualMarkdown);
  const rendered = await renderMarkdown(body, "Freight-Fate");
  const manualHtml = rendered && body ? addManualHeadingIds(rendered, body) : null;

  return (
    <>
      <PageHeader
        title="Freight Fate 2.0 beta player manual"
        intro="How to play, from your first delivery to traffic, radio, settings, and career choices."
      />
      <div className="my-6 flex flex-wrap gap-4">
        <ButtonLink href={betaManual} variant="secondary">
          Read the 2.0 beta manual on GitHub
        </ButtonLink>
        <ButtonLink href={stableManual} variant="secondary">
          Read the 1.9.9 stable manual on GitHub
        </ButtonLink>
      </div>
      <Section>
        {manualHtml ? (
          <div dangerouslySetInnerHTML={{ __html: manualHtml }} />
        ) : (
          <p>
            The 2.0 beta manual could not load. Use the 2.0 beta link above to read it on GitHub.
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
