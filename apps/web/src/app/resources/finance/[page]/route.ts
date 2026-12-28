import { redirect } from "next/navigation";
import { after } from "next/server";
import { provideCopying } from "@/lib/resources/finance-page";
import { financePageHref } from "@/lib/resources/resource";
import { requireMember } from "@/lib/server/access";
import { checkFinancePage, withSheets } from "@/lib/server/finance-pages";
import { loadFinancePage } from "@/lib/server/resources";

// The finance team's page, filling the whole window exactly as they made it.
export async function GET(_request: Request, { params }: RouteContext<"/resources/finance/[page]">) {
  const { page: slug } = await params;
  await requireMember(financePageHref(slug));
  let page = await loadFinancePage(slug);
  if (!page) redirect("/resources");
  if (page.html) {
    // People never wait for GitHub: a newer version shows on the next visit.
    after(() => checkFinancePage(slug));
  } else {
    // Nothing to show yet, so the first visitor waits for the first copy.
    await checkFinancePage(slug);
    page = await loadFinancePage(slug);
  }
  if (!page?.html) return new Response("This page isn’t here yet. Please check back soon.", { status: 404 });
  return new Response(await withSheets(provideCopying(page.html)), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      // No allow-same-origin: the page's code cannot reach the portal or the person's sign-in.
      "content-security-policy": "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals allow-downloads; frame-ancestors 'none'",
      "cache-control": "private, no-cache",
      "x-content-type-options": "nosniff",
    },
  });
}
