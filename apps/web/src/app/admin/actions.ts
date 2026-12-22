"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { YM_EMAIL_DOMAIN } from "@/lib/form/schema";
import { requireItAdmin } from "@/lib/server/access";
import { syncDirectorySheetLater } from "@/lib/server/directory-sheet";
import { supabaseSession } from "@/lib/server/supabase-session";

// Permanently removes a person and all their responses. The database checks IT access again.
export async function deletePerson(userId: string): Promise<{ ok: boolean }> {
  await requireItAdmin();
  const id = z.guid().parse(userId);
  const db = await supabaseSession();
  const { error } = await db.rpc("delete_person", { person_id: id });
  // P0002: already deleted, so only the list needs refreshing.
  if (error && error.code !== "P0002") {
    console.error("[admin] deletePerson failed", error);
    return { ok: false };
  }
  syncDirectorySheetLater();
  refresh();
  return { ok: true };
}

export type SetYmEmailResult = { ok: true } | { ok: false; error: string };

// Records the YM email IT created, on the person's profile and in the directory.
export async function setYmEmail(userId: string, email: string): Promise<SetYmEmailResult> {
  await requireItAdmin();
  const input = z.object({ id: z.guid(), email: z.string().trim().toLowerCase().max(254) }).safeParse({ id: userId, email });
  if (!input.success) return { ok: false, error: "That didn’t work. Please try again." };
  const db = await supabaseSession();
  const { error } = await db.rpc("set_ym_email", { person_id: input.data.id, new_email: input.data.email });
  if (error) {
    if (error.code === "22023") return { ok: false, error: `Enter an @${YM_EMAIL_DOMAIN} address.` };
    if (error.code === "23505") return { ok: false, error: "Another person already uses that email." };
    console.error("[admin] setYmEmail failed", error);
    return { ok: false, error: "That didn’t work. Please try again." };
  }
  syncDirectorySheetLater();
  refresh();
  return { ok: true };
}
