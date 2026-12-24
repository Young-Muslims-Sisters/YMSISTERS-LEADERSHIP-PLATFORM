"use client";

import { useSyncExternalStore } from "react";
import { financePageHref } from "@/lib/resources/resource";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

// The finance team's own page. The sandbox keeps its code away from the portal and the person's sign-in.
// A link to one section (#receipts) is passed along, so it opens at that section.
export function FinanceFrame({ slug, title }: { slug: string; title: string }) {
  const section = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  return (
    <iframe title={title} src={`${financePageHref(slug)}/content${section}`}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" allow="clipboard-write"
      className="mt-5 block h-[calc(100dvh-13.5rem)] min-h-[480px] w-full rounded-xl border border-sage-300 bg-white" />
  );
}
