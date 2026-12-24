import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name} (see apps/web/.env.example)`);
  return value;
}

// Server configuration. Read lazily so a missing value fails the request, not the build.
export const env = {
  get supabaseUrl() {
    return required("NEXT_PUBLIC_SUPABASE_URL");
  },
  get serviceRoleKey() {
    return required("SUPABASE_SERVICE_ROLE_KEY");
  },
  get publishableKey() {
    return required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  },
  get cycleYear() {
    const year = Number(process.env.FORM_CYCLE_YEAR ?? "2027");
    if (!Number.isInteger(year) || year < 2027) throw new Error("FORM_CYCLE_YEAR must be a year >= 2027");
    return year;
  },
  // Shared code that opens the public form. Unset: no code locally, but a deployed site keeps the form closed.
  get formAccessCode() {
    return process.env.FORM_ACCESS_CODE?.trim() || null;
  },
  get emailTransport() {
    // Unset = off: emails stay queued (and are sent later) until a transport is chosen.
    return (process.env.EMAIL_TRANSPORT || "off") as "off" | "console" | "mailpit" | "smtp";
  },
  get emailFrom() {
    return process.env.EMAIL_FROM ?? "YM Sisters Leadership <no-reply@example.org>";
  },
  get mailpitUrl() {
    return process.env.MAILPIT_URL ?? "http://127.0.0.1:54424";
  },
  get smtp() {
    return {
      host: required("SMTP_HOST"),
      port: Number(process.env.SMTP_PORT ?? "465"),
      user: required("SMTP_USER"),
      pass: required("SMTP_PASSWORD"),
    };
  },
  // Emails wait as queued until this time (ISO, e.g. 2026-12-04T12:00:00Z), then go out on the next run.
  get emailStartAt() {
    const value = process.env.EMAIL_START_AT;
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error("EMAIL_START_AT must be an ISO date and time");
    return date;
  },
  // Links in emails.
  get siteUrl() {
    return process.env.VERCEL_ENV === "production" ? "https://ymleadership.app" : "http://localhost:3000";
  },
  // Who SRCs should contact when something in a notification is wrong.
  get itContactEmail() {
    return process.env.IT_CONTACT_EMAIL || null;
  },
  // Google Sheet copy of the directory. Both unset (e.g. locally): no sheet is written.
  // The key is the service account's JSON key file, pasted whole or base64-encoded.
  get directorySheet() {
    const sheetId = process.env.DIRECTORY_SHEET_ID?.trim();
    const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY?.trim();
    if (!sheetId || !raw) return null;
    const key = JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8")) as { client_email?: string; private_key?: string };
    if (!key.client_email || !key.private_key) throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY must be a service account JSON key");
    return { sheetId, key: { client_email: key.client_email, private_key: key.private_key } };
  },
  // Reads the finance team's private GitHub repo. Not set (e.g. locally): only public repos can be copied.
  get financeGithubToken() {
    return process.env.FINANCE_GITHUB_TOKEN?.trim() || null;
  },
  // Protects the retry endpoint that Vercel Cron calls.
  get cronSecret() {
    return process.env.CRON_SECRET || null;
  },
};
