import { env } from "@/lib/server/env";
import { syncDirectorySheet } from "@/lib/server/directory-sheet";
import { checkAllFinancePages } from "@/lib/server/finance-pages";
import { sendQueuedNotifications } from "@/lib/server/notifications";

export const maxDuration = 300;

// Retries SRC emails that failed or were never sent, and rewrites the directory
// Google Sheet and the finance pages in case a change was missed. Called by Vercel Cron, which sends
// "Authorization: Bearer $CRON_SECRET".
export async function GET(request: Request) {
  const secret = env.cronSecret;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const sheet = await syncDirectorySheet().catch((err) => {
    console.error("[sheet] directory sync failed", err);
    return { status: "failed" as const };
  });
  const finance = await checkAllFinancePages().catch((err) => {
    console.error("[finance] daily check failed", err);
    return { status: "failed" as const };
  });
  return Response.json({ ...(await sendQueuedNotifications()), sheet, finance });
}
