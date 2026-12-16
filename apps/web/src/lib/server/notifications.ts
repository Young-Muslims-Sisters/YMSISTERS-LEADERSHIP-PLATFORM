import "server-only";
import { ROLE_COLUMNS, toPosition, type RoleRow } from "./directory";
import { sendEmail, type Email } from "./email";
import { env } from "./env";
import { supabaseAdmin } from "./supabase-admin";

type Named = { name: string } | null;
type Delivery = { id: string; submission_id: string; kind: "src_group" | "ym_email_request"; recipient_email: string };
type Submission = {
  cycle_year: number;
  revision: number;
  involvement: string;
  // Typed in when the person's SR / Region or NeighborNet is not on the list.
  location_other: string | null;
  neighbor_net_other: string | null;
  person: {
    first_name: string; last_name: string; email: string; phone: string | null; region: Named; subregion: Named; neighbor_net: Named;
    details: { ym_email: string | null } | null;
  };
  roles: RoleRow[];
};

const COLUMNS =
  "cycle_year, revision, involvement, location_other:answers->submitted->>locationOther, neighbor_net_other:answers->submitted->>neighborNetOther, " +
  "person:users!annual_submissions_user_id_fkey(first_name, last_name, email, phone, region:regions(name), subregion:subregions(name), neighbor_net:neighbor_nets(name), details:user_private_details(ym_email)), " +
  `roles:role_assignments(${ROLE_COLUMNS})`;

// Sends queued emails: one submission's (right after it is saved), or every
// due one (retries). Each email is claimed first, so it goes out once.
// With EMAIL_TRANSPORT unset, or before EMAIL_START_AT, emails stay queued.
export async function sendQueuedNotifications(submissionId?: string): Promise<{ sent: number; failed: number }> {
  const startAt = env.emailStartAt;
  if (env.emailTransport === "off" || (startAt && Date.now() < startAt.getTime())) return { sent: 0, failed: 0 };
  const db = supabaseAdmin();
  const totals = { sent: 0, failed: 0 };
  // Up to 200 per run, so a backlog clears in one daily run.
  for (let batch = 0; batch < 10; batch++) {
    const { data, error } = await db.rpc("claim_notification_deliveries", { p_limit: BATCH, p_submission_id: submissionId ?? null });
    if (error) throw error;
    const { sent, failed } = await sendClaimed(data as Delivery[]);
    totals.sent += sent;
    totals.failed += failed;
    if (data.length < BATCH) break;
  }
  return totals;
}

const BATCH = 20;

async function sendClaimed(deliveries: Delivery[]) {
  const db = supabaseAdmin();
  let sent = 0;
  let failed = 0;
  for (const delivery of deliveries) {
    let messageId: string | null = null;
    let failure: string | null = null;
    try {
      messageId = await sendEmail(await buildEmail(delivery));
      sent++;
    } catch (err) {
      failure = err instanceof Error ? err.message : String(err);
      failed++;
      console.error(`[notifications] delivery ${delivery.id} failed`, err);
    }
    const { error: finishError } = await db.rpc("finish_notification_delivery", {
      p_id: delivery.id, p_error: failure, p_message_id: messageId,
    });
    if (finishError) console.error(`[notifications] could not record delivery ${delivery.id}`, finishError);
  }
  return { sent, failed };
}

async function buildEmail(delivery: Delivery): Promise<Email> {
  const { data, error } = await supabaseAdmin()
    .from("annual_submissions").select(COLUMNS).eq("id", delivery.submission_id)
    .single().overrideTypes<Submission, { merge: false }>();
  if (error) throw error;
  return delivery.kind === "ym_email_request"
    ? ymEmailRequest(data, delivery.recipient_email)
    : notificationEmail(data, delivery.recipient_email);
}

// Informational only: SRCs never approve anything. No private answers.
function notificationEmail(s: Submission, to: string): Email {
  const p = s.person;
  const name = `${p.first_name} ${p.last_name}`;
  const location = locationOf(s);
  const current = s.roles.filter((r) => r.is_current).map(toPosition)
    .map((pos) => `- ${[pos.name, pos.detail].filter(Boolean).join(", ")}${pos.place ? ` (${pos.place})` : ""}`);
  const it = env.itContactEmail;

  const text = [
    "Assalamu alaikum!",
    "",
    s.revision > 1
      ? `${name} just updated their ${s.cycle_year} YM Sisters leadership form, and the leadership directory has been updated!`
      : `${name} just filled out the ${s.cycle_year} YM Sisters leadership form, and the leadership directory has been updated!`,
    "",
    `Name: ${name}`,
    ...(p.details?.ym_email ? [`YM email: ${p.details.ym_email}`] : []),
    `Email: ${p.email}`,
    `Location: ${location}`,
    `Involvement: ${s.involvement === "cloud" ? "Cloud" : "Active leadership"}`,
    ...(current.length ? ["Current positions:", ...current] : []),
    "",
    `See everyone in the leadership directory: ${env.siteUrl}/directory`,
    "",
    it
      ? `This email is just to update you. If something here looks wrong, email YM Sisters IT at ${it} so we can get it fixed!`
      : "This email is just to update you. If something here looks wrong, let YM Sisters IT know so we can get it fixed!",
    "",
    "JazakAllahu khairan,",
    "YM Sisters IT",
    "",
    "--",
    "Sent automatically by the YM Sisters Leadership Platform when someone in your area fills out the leadership form.",
  ].join("\n");

  return { to, subject: `Leadership form${s.revision > 1 ? " update" : ""}: ${name} (${p.subregion?.name ?? p.region?.name ?? "no location"})`, text, replyTo: it ?? undefined };
}

// For IT: someone answered that they need a YM email created.
function ymEmailRequest(s: Submission, to: string): Email {
  const p = s.person;
  const name = `${p.first_name} ${p.last_name}`;
  const text = [
    `${name} said on the ${s.cycle_year} leadership form that they need a YM email.`,
    "",
    `Name: ${name}`,
    `Personal email: ${p.email}`,
    ...(p.phone ? [`Phone: ${p.phone}`] : []),
    `Location: ${locationOf(s)}`,
    "",
    `IT dashboard: ${env.siteUrl}/admin`,
  ].join("\n");
  return { to, subject: `YM email needed: ${name}`, text };
}

function locationOf({ person: p, location_other, neighbor_net_other }: Submission) {
  const notListed = (name: string | null) => name && `${name} (not listed)`;
  return [notListed(neighbor_net_other) ?? p.neighbor_net?.name, notListed(location_other) ?? p.subregion?.name ?? p.region?.name].filter(Boolean).join(", ") || "No location given";
}
