import { redirect } from "next/navigation";
import { financePageHref } from "@/lib/resources/resource";

// Section links copied before 2026-12-25 have this address. The browser keeps the #section.
export async function GET(_request: Request, { params }: RouteContext<"/resources/finance/[page]/content">) {
  redirect(financePageHref((await params).page));
}
