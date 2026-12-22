"use server";

import { annualFormSchema, fieldErrors, type AnnualFormValues } from "@/lib/form/schema";
import { env } from "@/lib/server/env";
import { hasFormAccess, unlockWithCode } from "@/lib/server/form-access";
import { checkIdentity } from "@/lib/server/identity";
import { submitAnnualForm } from "@/lib/server/submission";
import { sendQueuedNotifications } from "@/lib/server/notifications";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { syncDirectorySheetLater } from "@/lib/server/directory-sheet";

// Anyone can call this, so every input is re-validated here.

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const GENERIC_ERROR = "Something went wrong on our side. Please try again in a moment.";

const MISMATCH_ERROR =
  "This email is already on file with a different date of birth. Check both, or contact YM IT if you need help.";

export type UnlockState = { error: string | null };

const UNLOCK_ERRORS = {
  wrong: "That code isn’t right. Check the message with the form link and try again.",
  too_many_attempts: "Too many wrong codes. Please try again in an hour.",
  locked: "The form isn’t open right now. Please contact YM IT.",
} as const;

// Checks the shared access code and remembers it in a cookie, then reloads the form.
export async function unlockForm(_previous: UnlockState, formData: FormData): Promise<UnlockState> {
  const code = formData.get("code");
  if (typeof code !== "string" || !code.trim() || code.length > 200) return { error: "Enter the access code." };
  try {
    const result = await unlockWithCode(code);
    if (result !== "ok") return { error: UNLOCK_ERRORS[result] };
  } catch (err) {
    console.error("[form] unlockForm failed", err);
    return { error: GENERIC_ERROR };
  }
  redirect("/");
}

// Validates the form, then saves the submission in one database transaction.
export async function submitForm(values: AnnualFormValues): Promise<ActionResult> {
  // The code screen can be skipped by calling this directly, so the code is checked here too.
  if (!(await hasFormAccess())) {
    return { ok: false, error: "Your access code has expired. Reload the page and enter the code again." };
  }
  const parsed = annualFormSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: "Some answers need attention.", fieldErrors: fieldErrors(parsed.error) };
  }
  try {
    const identity = await checkIdentity(parsed.data.email, parsed.data.birthday);
    if (identity === "mismatch") return { ok: false, error: MISMATCH_ERROR };
    if (identity === "too_many_attempts") {
      return { ok: false, error: "Too many attempts for this email. Please try again in an hour." };
    }
    const { submission_id } = await submitAnnualForm(parsed.data, env.cycleYear);
    // The SRC email goes out after the response; a failure is retried later and never undoes the submission.
    after(() => sendQueuedNotifications(submission_id).catch((err) => console.error("[form] SRC email failed", err)));
    syncDirectorySheetLater();
    return { ok: true };
  } catch (err) {
    console.error("[form] submitForm failed", err);
    return { ok: false, error: GENERIC_ERROR };
  }
}
