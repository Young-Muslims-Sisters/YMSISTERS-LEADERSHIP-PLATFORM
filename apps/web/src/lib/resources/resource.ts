import { z } from "zod";

// What a resource is, and the rules for listing, searching and saving one.

export const KINDS = {
  google_doc: "Google Doc",
  google_sheet: "Google Sheet",
  google_slides: "Google Slides",
  google_form: "Google Form",
  drive_folder: "Drive folder",
  pdf: "PDF",
  word: "Word doc",
  video: "Video",
  form: "Form",
  web_page: "Web page",
  file: "File",
} as const;
export type Kind = keyof typeof KINDS;

export type Category = { slug: string; name: string };

export type Resource = {
  id: string;
  title: string;
  url: string;
  kind: Kind;
  category: Category;
  updatedOn: string | null; // YYYY-MM-DD
  isPinned: boolean;
};

// The page with one category already chosen.
export const categoryHref = (slug: string | null) => (slug ? `/resources?category=${slug}` : "/resources");

// Handbooks and reports copied from the finance team's GitHub.
export const financePageHref = (slug: string) => `/resources/finance/${slug}`;
export const isFinancePage = (url: string) => url.startsWith(financePageHref(""));

// Pages of this platform open in the same tab. Everything else is an outside link.
export const isInternal = (url: string) => url.startsWith("/");

// By category, then title, A to Z. Report titles end in the year, so those go newest first.
export function compareResources(a: Resource, b: Resource): number {
  if (a.category.slug !== b.category.slug) return a.category.name.localeCompare(b.category.name);
  const order = a.title.localeCompare(b.title, "en", { numeric: true });
  return a.category.slug === "reports" ? -order : order;
}

// Search -----------------------------------------------------------------------

// Short forms and full names find each other.
const SAME_MEANING: [pattern: RegExp, also: string][] = [
  [/\bnn\b/, "neighbornet"],
  [/\bneighbornets?\b/, "nn"],
  [/\bnnc\b/, "neighbornet coordinator nn"],
  [/\bsrc\b/, "subregional coordinator sr"],
  [/\bsubregional coordinator\b/, "src sr"],
  [/\bsr\b/, "subregion subregional"],
  [/\bsubregion(al)?\b/, "sr"],
];

const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function searchText(r: Resource): string {
  const text = words(`${r.title.replace(/\(sub\)region/gi, "subregion region")} ${r.category.name} ${KINDS[r.kind]}`);
  return ` ${text} ${SAME_MEANING.filter(([pattern]) => pattern.test(text)).map(([, also]) => also).join(" ")}`;
}

// Every word typed must start a word of the title, category or type.
export function searchResources(resources: Resource[], search: string): Resource[] {
  const typed = words(search).split(" ").filter(Boolean);
  if (typed.length === 0) return resources;
  return resources.filter((r) => {
    const text = searchText(r);
    return typed.every((word) => text.includes(` ${word}`));
  });
}

// Saving -----------------------------------------------------------------------

// The type a link points at, or null when the link alone does not say (such as a file in Drive).
export function detectKind(link: string): Kind | null {
  if (isInternal(link)) return "web_page";
  if (!URL.canParse(link)) return null;
  const { hostname, pathname } = new URL(link);
  if (hostname === "docs.google.com") {
    if (pathname.startsWith("/document/")) return "google_doc";
    if (pathname.startsWith("/spreadsheets/")) return "google_sheet";
    if (pathname.startsWith("/presentation/")) return "google_slides";
    if (pathname.startsWith("/forms/")) return "google_form";
    return null;
  }
  if (hostname === "forms.gle") return "google_form";
  if (hostname === "drive.google.com") return pathname.includes("/folders/") ? "drive_folder" : null;
  if (/(^|\.)jotform\.com$/.test(hostname)) return "form";
  if (/(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(hostname)) return "video";
  if (/\.pdf$/i.test(pathname)) return "pdf";
  if (/\.docx?$/i.test(pathname)) return "word";
  return "web_page";
}

const isLink = (value: string) =>
  /^\/resources(\/[a-z0-9-]+)+$/.test(value) || (/^https:\/\/\S+$/.test(value) && URL.canParse(value));

// The database repeats these rules.
export const resourceSchema = z.object({
  url: z.string().trim().max(2000, "This link is too long").refine(isLink, "Enter a full link that starts with https://"),
  title: z.string().trim().min(1, "Enter a title").max(160, "Keep the title under 160 characters"),
  kind: z.enum(Object.keys(KINDS) as [Kind, ...Kind[]], "Choose a type"),
  category: z.string().min(1, "Choose a category"),
  updatedOn: z.union([z.literal(""), z.iso.date("Enter a full date")]),
  isPinned: z.boolean(),
});

// The form before it is checked: nothing chosen yet is an empty string.
export type ResourceValues = Omit<z.input<typeof resourceSchema>, "kind"> & { kind: Kind | "" };
export type ResourceErrors = Partial<Record<keyof ResourceValues, string>>;

export function checkResource(values: ResourceValues): { data: z.output<typeof resourceSchema>; errors: null } | { data: null; errors: ResourceErrors } {
  const result = resourceSchema.safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: ResourceErrors = {};
  for (const issue of result.error.issues) errors[issue.path[0] as keyof ResourceValues] ??= issue.message;
  return { data: null, errors };
}
