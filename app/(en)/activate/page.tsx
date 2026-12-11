import { ActivatePage } from "@/components/pages/ActivatePage";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Activate Freight Fate",
  alternates: languageAlternates("/activate"),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  // Read server-side so the field arrives filled on first paint. A
  // useSearchParams() + post-mount useEffect would fill the field after a
  // screen reader has already passed it, silently.
  const { code } = await searchParams;
  return <ActivatePage code={code ?? ""} />;
}
