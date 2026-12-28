import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { BookIcon, ClipboardIcon, DocIcon, ExternalLinkIcon, FolderIcon, GlobeIcon, SheetIcon, VideoIcon } from "@/components/form/icons";
import { isFinancePage, isInternal, type Kind, type Resource } from "@/lib/resources/resource";

const ICONS: Record<Kind, ComponentType<SVGProps<SVGSVGElement>>> = {
  google_doc: DocIcon, word: DocIcon, file: DocIcon, google_slides: BookIcon, pdf: BookIcon, google_sheet: SheetIcon,
  google_form: ClipboardIcon, form: ClipboardIcon, video: VideoIcon, drive_folder: FolderIcon, web_page: GlobeIcon,
};

export function KindIcon({ kind }: { kind: Kind }) {
  const Icon = ICONS[kind];
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-mint-100 text-forest-950">
      <Icon strokeWidth={1.7} className="size-5" />
    </span>
  );
}

// Outside links and full-screen finance pages open in a new tab, so people keep their place here.
export function ResourceLink({ resource, className, children }: { resource: Resource; className: string; children: ReactNode }) {
  if (isInternal(resource.url) && !isFinancePage(resource.url)) return <Link href={resource.url} className={className}>{children}</Link>;
  return (
    <a href={resource.url} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <ExternalLinkIcon className="size-4 shrink-0" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export const shortDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date));
