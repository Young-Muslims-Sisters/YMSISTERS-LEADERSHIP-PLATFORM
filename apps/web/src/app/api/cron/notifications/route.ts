import { env } from "@/lib/server/env";
import { sendQueuedNotifications } from "@/lib/server/notifications";

export const maxDuration = 300;

// Retries SRC emails that failed or were never sent. Called by Vercel Cron,
// which sends "Authorization: Bearer $CRON_SECRET".
export async function GET(request: Request) {
  const secret = env.cronSecret;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await sendQueuedNotifications());
}
