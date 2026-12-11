"use client";

import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useState, type ReactNode } from "react";
import { usePageT } from "@/components/i18n/PageMessages";
import { Section } from "@/components/Section";
import english from "@/messages/en/connect.json";

// As FreightFateOnlineProviders: Clerk's identity bridged to Convex, or a
// notice when the build has no Convex URL.
export function GamesProviders({ children }: { children: ReactNode }) {
  const t = usePageT("connect", english);
  const [client] = useState(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    return url ? new ConvexReactClient(url) : null;
  });

  if (!client) {
    return (
      <Section title={t("unavailable.title")}>
        <p>{t("unavailable.body")}</p>
      </Section>
    );
  }

  return (
    <ConvexProviderWithClerk client={client} useAuth={useAuth}>
      {children}
    </ConvexProviderWithClerk>
  );
}
