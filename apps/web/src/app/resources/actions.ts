"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { githubPage } from "@/lib/resources/finance-page";
import { checkResource, type ResourceErrors, type ResourceValues } from "@/lib/resources/resource";
import { requireMember } from "@/lib/server/access";
import { addFinancePage } from "@/lib/server/finance-pages";
import { canEditResources } from "@/lib/server/resources";
import { supabaseSession } from "@/lib/server/supabase-session";

// Every action runs as the signed-in person. The database lets only editors make changes.

export type SaveResult = { ok: true } | { ok: false; message?: string; errors?: ResourceErrors };

const FAILED = "That didn’t save. Please try again.";
const GONE = "Someone removed this resource, or you can no longer edit it. Reload the page to see the latest.";

// Adds a resource, or changes the one with this id.
export async function saveResource(id: string | null, values: ResourceValues): Promise<SaveResult> {
  await requireMember("/resources");
  const { data, errors } = checkResource(values);
  if (errors) return { ok: false, errors };
  let { url } = data;
  // A page on GitHub is shown inside the portal, and kept up to date there.
  const page = githubPage(url);
  if (page) {
    if (!(await canEditResources())) return { ok: false, message: GONE };
    const added = await addFinancePage(page, data.title).catch((err) => {
      console.error("[resources] adding a finance page failed", err);
      return null;
    });
    if (!added) return { ok: false, message: FAILED };
    if ("problem" in added) return { ok: false, errors: { url: added.problem } };
    url = added.url;
  }
  const row = {
    title: data.title, url, kind: data.kind, category_slug: data.category,
    updated_on: data.updatedOn || null, is_pinned: data.isPinned,
  };
  const db = await supabaseSession();
  const { data: saved, error } = id
    ? await db.from("resources").update(row).eq("id", z.guid().parse(id)).select("id")
    : await db.from("resources").insert(row).select("id");
  if (error?.code === "23505") return { ok: false, errors: { url: "This link is already in Resources" } };
  if (error) {
    console.error("[resources] save failed", error.code, error.message);
    return { ok: false, message: FAILED };
  }
  if (saved.length === 0) return { ok: false, message: GONE };
  refresh();
  return { ok: true };
}

export async function removeResource(id: string): Promise<SaveResult> {
  await requireMember("/resources");
  const db = await supabaseSession();
  const { data: removed, error } = await db.from("resources").delete().eq("id", z.guid().parse(id)).select("id");
  if (error) {
    console.error("[resources] remove failed", error.code, error.message);
    return { ok: false, message: "That didn’t work. Please try again." };
  }
  if (removed.length === 0) return { ok: false, message: GONE };
  refresh();
  return { ok: true };
}
