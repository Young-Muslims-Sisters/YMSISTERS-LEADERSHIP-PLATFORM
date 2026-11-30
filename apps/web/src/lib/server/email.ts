import "server-only";
import { createTransport } from "nodemailer";
import { env } from "./env";

export type Email = { to: string; subject: string; text: string; replyTo?: string };

// mailpit = local inbox, console = log only, smtp = real provider (e.g. Google Workspace).
// Returns the provider's message id when there is one.
export async function sendEmail(email: Email): Promise<string | null> {
  switch (env.emailTransport) {
    case "mailpit":
      return sendViaMailpit(email);
    case "console":
      console.info(`[email] to=${email.to} subject=${JSON.stringify(email.subject)}\n${email.text}`);
      return null;
    case "smtp":
      return sendViaSmtp(email);
    case "off":
      throw new Error("EMAIL_TRANSPORT is not set");
    default:
      throw new Error(`Unknown EMAIL_TRANSPORT ${String(env.emailTransport)}`);
  }
}

let smtp: ReturnType<typeof createTransport> | undefined;

async function sendViaSmtp({ to, subject, text, replyTo }: Email) {
  // One pooled connection, reused across the emails in a run.
  if (!smtp) {
    const { host, port, user, pass } = env.smtp;
    smtp = createTransport({ pool: true, maxConnections: 1, host, port, secure: port === 465, auth: { user, pass } });
  }
  const info = await smtp.sendMail({ from: env.emailFrom, to, subject, text, replyTo });
  return info.messageId ?? null;
}

async function sendViaMailpit({ to, subject, text, replyTo }: Email) {
  const from = parseAddress(env.emailFrom);
  const res = await fetch(`${env.mailpitUrl}/api/v1/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ From: from, To: [{ Email: to }], Subject: subject, Text: text, ...(replyTo && { ReplyTo: [{ Email: replyTo }] }) }),
  });
  if (!res.ok) throw new Error(`Mailpit send failed: ${res.status}`);
  const body = (await res.json().catch(() => null)) as { ID?: string } | null;
  return body?.ID ?? null;
}

function parseAddress(value: string): { Email: string; Name?: string } {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { Name: match[1].replace(/^"|"$/g, ""), Email: match[2] } : { Email: value.trim() };
}
