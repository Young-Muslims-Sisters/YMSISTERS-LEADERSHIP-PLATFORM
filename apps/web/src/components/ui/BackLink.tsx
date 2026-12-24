import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeftIcon } from "@/components/form/icons";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-medium hover:underline">
      <ChevronLeftIcon className="size-4" />{children}
    </Link>
  );
}
