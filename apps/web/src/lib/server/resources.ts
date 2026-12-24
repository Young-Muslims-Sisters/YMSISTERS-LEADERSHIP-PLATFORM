import "server-only";
import { compareResources, financePageHref, isFinancePage, type Category, type Kind, type Resource } from "@/lib/resources/resource";
import { supabaseSession } from "./supabase-session";

// Reads as the signed-in person, so database rules decide what comes back.

type Row = {
  id: string; title: string; url: string; kind: Kind; updated_on: string | null; is_pinned: boolean;
  category: Category;
};

export async function loadResources(): Promise<Resource[]> {
  const db = await supabaseSession();
  const [{ data, error }, financeDates] = await Promise.all([
    db.from("resources").select("id, title, url, kind, updated_on, is_pinned, category:resource_categories(slug, name)")
      .overrideTypes<Row[], { merge: false }>(),
    loadFinanceDates(),
  ]);
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    title: r.title,
    url: r.url,
    kind: r.kind,
    category: r.category,
    // Finance pages know their own dates.
    updatedOn: isFinancePage(r.url) ? financeDates.get(r.url)?.slice(0, 10) ?? null : r.updated_on,
    isPinned: r.is_pinned,
  })).sort(compareResources);
}

export async function loadCategories(): Promise<Category[]> {
  const db = await supabaseSession();
  const { data, error } = await db.from("resource_categories").select("slug, name").order("name").overrideTypes<Category[], { merge: false }>();
  if (error) throw error;
  return data;
}

export async function canEditResources(): Promise<boolean> {
  const db = await supabaseSession();
  const { data, error } = await db.rpc("can_edit_resources");
  if (error) throw error;
  return data === true;
}

// False while Resources is being tested, except for editors.
export async function canSeeResources(): Promise<boolean> {
  const db = await supabaseSession();
  const { data, error } = await db.rpc("can_see_resources");
  if (error) throw error;
  return data === true;
}

// Finance pages --------------------------------------------------------------------

// When each last changed. A page is missing until its first copy arrives.
async function loadFinanceDates(): Promise<Map<string, string>> {
  const db = await supabaseSession();
  const { data, error } = await db.from("finance_pages").select("slug, changed_at").not("changed_at", "is", null)
    .overrideTypes<{ slug: string; changed_at: string }[], { merge: false }>();
  if (error) throw error;
  return new Map(data.map((p) => [financePageHref(p.slug), p.changed_at]));
}

// Null when it is not listed in Resources.
export async function loadFinancePage(slug: string): Promise<{ title: string; changedAt: string | null } | null> {
  const db = await supabaseSession();
  const [resource, page] = await Promise.all([
    db.from("resources").select("title").eq("url", financePageHref(slug)).maybeSingle<{ title: string }>(),
    db.from("finance_pages").select("changed_at").eq("slug", slug).maybeSingle<{ changed_at: string | null }>(),
  ]);
  if (resource.error ?? page.error) throw resource.error ?? page.error;
  return resource.data && page.data && { title: resource.data.title, changedAt: page.data.changed_at };
}

export async function loadFinanceHtml(slug: string): Promise<string | null> {
  const db = await supabaseSession();
  const { data, error } = await db.from("finance_pages").select("html").eq("slug", slug).maybeSingle<{ html: string | null }>();
  if (error) throw error;
  return data?.html ?? null;
}
