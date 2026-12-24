import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Resources } from "@/components/resources/Resources";
import { AppShell, PageLoading } from "@/components/ui/AppShell";
import { requireMember } from "@/lib/server/access";
import { canEditResources, canSeeResources, loadCategories, loadResources } from "@/lib/server/resources";

export const metadata: Metadata = { title: "YM Sisters Resources" };

type Props = PageProps<"/resources">;

export default function ResourcesPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ResourcesLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function ResourcesLoader({ searchParams }: Pick<Props, "searchParams">) {
  const access = await requireMember("/resources");
  if (!(await canSeeResources())) redirect("/directory");
  const [resources, categories, canEdit, query] = await Promise.all([loadResources(), loadCategories(), canEditResources(), searchParams]);
  const category = categories.find((c) => c.slug === query.category)?.slug ?? null;
  return (
    <AppShell access={access} seesResources active="/resources">
      <Resources resources={resources} categories={categories} canEdit={canEdit} initialCategory={category} />
    </AppShell>
  );
}
