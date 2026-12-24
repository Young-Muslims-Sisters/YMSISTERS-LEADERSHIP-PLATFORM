import { redirect } from "next/navigation";
import { financePageHref } from "@/lib/resources/resource";
import { getAccess } from "@/lib/server/access";
import { withSheets } from "@/lib/server/finance-pages";
import { loadFinanceHtml } from "@/lib/server/resources";

// The finance team's page itself, shown inside the frame on its page here.
export async function GET(request: Request, { params }: RouteContext<"/resources/finance/[page]/content">) {
  const { page: slug } = await params;
  // Opened on its own (such as from a copied section link): show it inside the portal. The browser keeps the #section.
  if (request.headers.get("sec-fetch-dest") === "document") redirect(financePageHref(slug));
  if ((await getAccess()) === "none") return new Response("Please sign in again.", { status: 401 });
  const html = await loadFinanceHtml(slug);
  if (!html) return new Response("This page isn’t here yet.", { status: 404 });
  return new Response(await withSheets(html), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Same limits as the frame, so they hold however this address is opened.
      "content-security-policy": "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; frame-ancestors 'self'",
      "cache-control": "private, no-cache",
      "x-content-type-options": "nosniff",
    },
  });
}
