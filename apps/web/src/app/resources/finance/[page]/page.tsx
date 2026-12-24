import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";
import { FinanceFrame } from "@/components/resources/FinanceFrame";
import { AppShell, PageLoading, PageTitle } from "@/components/ui/AppShell";
import { BackLink } from "@/components/ui/BackLink";
import { categoryHref, financePageHref } from "@/lib/resources/resource";
import { requireMember } from "@/lib/server/access";
import { checkFinancePage } from "@/lib/server/finance-pages";
import { loadFinancePage } from "@/lib/server/resources";

export const metadata: Metadata = { title: "YM Sisters Finance" };

type Props = PageProps<"/resources/finance/[page]">;

export default function FinancePage({ params }: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <FinancePageLoader params={params} />
    </Suspense>
  );
}

const fullDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

async function FinancePageLoader({ params }: Pick<Props, "params">) {
  const { page: slug } = await params;
  const access = await requireMember(financePageHref(slug));
  const page = await loadFinancePage(slug);
  if (!page) notFound();
  let { changedAt } = page;
  if (changedAt) {
    // People never wait for GitHub: a newer version shows on the next visit.
    after(() => checkFinancePage(slug));
  } else {
    // Nothing to show yet, so the first visitor waits for the first copy.
    const check = await checkFinancePage(slug);
    if (check.status === "updated") changedAt = check.changedAt;
  }

  return (
    <AppShell access={access} seesResources active="/resources">
      <div className="mb-1 text-muted"><BackLink href={categoryHref("finance")}>Finance</BackLink></div>
      <PageTitle subtitle={changedAt ? `Kept up to date by the finance team. Last changed ${fullDate.format(new Date(changedAt))}.` : undefined}>
        {page.title}
      </PageTitle>
      {changedAt ? <FinanceFrame slug={slug} title={page.title} /> : (
        <p className="mt-6 rounded-xl border border-sage-300 bg-white p-10 text-center text-[14px] text-muted">This page isn’t here yet. Please check back soon.</p>
      )}
    </AppShell>
  );
}
