import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { env } from "./env";
import { supabaseAdmin } from "./supabase-admin";

const COOKIE = "ym_form_access";
const MAX_FAILURES_PER_HOUR = 10;
const COOKIE_DAYS = 180;

// "open": no code needed (local development only). "locked": a deployed site with no code set, so nobody gets in.
type Gate = { kind: "open" } | { kind: "code"; code: string } | { kind: "locked" };

function gate(): Gate {
  const code = env.formAccessCode;
  if (code) return { kind: "code", code };
  return process.env.NODE_ENV === "production" ? { kind: "locked" } : { kind: "open" };
}

function sign(value: string): string {
  return createHmac("sha256", env.serviceRoleKey).update(value).digest("hex");
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Codes ignore case and surrounding spaces, so people can type them as they read them.
const normalize = (code: string) => code.trim().toLowerCase();

// The cookie holds a signature of the code, so changing the code closes the form for everyone until they enter the new one.
const tokenFor = (code: string) => sign(`form-access:${normalize(code)}`);

export function formLocked(): boolean {
  return gate().kind === "locked";
}

export async function hasFormAccess(): Promise<boolean> {
  const current = gate();
  if (current.kind !== "code") return current.kind === "open";
  const token = (await cookies()).get(COOKIE)?.value;
  return token !== undefined && sameText(token, tokenFor(current.code));
}

export type UnlockResult = "ok" | "wrong" | "too_many_attempts" | "locked";

export async function unlockWithCode(input: string): Promise<UnlockResult> {
  const current = gate();
  if (current.kind === "open") return "ok";
  if (current.kind === "locked") return "locked";

  const db = supabaseAdmin();
  const clientKey = await currentClientKey();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await db
    .from("form_access_failures")
    .select("id", { count: "exact", head: true })
    .eq("client_key", clientKey)
    .gte("created_at", since);
  if (error) throw error;
  if ((count ?? 0) >= MAX_FAILURES_PER_HOUR) return "too_many_attempts";

  if (!sameText(tokenFor(input), tokenFor(current.code))) {
    const { error: logError } = await db.from("form_access_failures").insert({ client_key: clientKey });
    if (logError) throw logError;
    return "wrong";
  }

  (await cookies()).set(COOKIE, tokenFor(current.code), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_DAYS * 24 * 60 * 60,
  });
  return "ok";
}

// Vercel sets x-forwarded-for itself, so the first address is the visitor's.
async function currentClientKey(): Promise<string> {
  const list = await headers();
  const ip = list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip") || "unknown";
  return sign(`form-client:${ip}`);
}
