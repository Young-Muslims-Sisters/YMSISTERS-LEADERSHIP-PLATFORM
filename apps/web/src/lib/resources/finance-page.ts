// Rules for the pages copied from the finance team's GitHub repos.

// A page's link on GitHub, such as https://github.com/owner/repo/blob/main/report.html. Null for any other link.
export function githubPage(link: string): { repo: string; file: string } | null {
  const [, repo, file] = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/main\/([^?#]+\.html)(?:[?#].*)?$/.exec(link) ?? [];
  if (!repo) return null;
  try {
    return { repo, file: decodeURIComponent(file) };
  } catch {
    return null;
  }
}

// The end of its address here: the title in small letters, with a number if that is taken.
export function pageSlug(title: string, taken: string[]): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

const MAX_LENGTH = 3_000_000;

// Why a file cannot replace the current copy, or null when it can.
export function pageProblem(html: string): string | null {
  if (html.length > MAX_LENGTH) return "The file is larger than 3 MB";
  if (!/<html[\s>]/i.test(html) || !/<\/html>\s*$/i.test(html)) return "The file is not a complete web page";
  return null;
}

const IMAGE_TYPES: Record<string, string> = {
  svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
};
const LOCAL_IMAGE = /(<img\b[^>]*?\ssrc=")(?:\.\/)?([\w-][\w/-]*\.(svg|png|jpe?g|gif|webp))"/gi;

// Images kept as files next to the page. They would not load here, so they are placed inside it.
export const localImages = (html: string): string[] => [...new Set([...html.matchAll(LOCAL_IMAGE)].map((m) => m[2]))];

export function embedImages(html: string, files: Map<string, Buffer>): string {
  return html.replace(LOCAL_IMAGE, (tag, start: string, name: string, extension: string) => {
    const file = files.get(name);
    return file ? `${start}data:${IMAGE_TYPES[extension.toLowerCase()]};base64,${file.toString("base64")}"` : tag;
  });
}

const SHEET_CSV = /https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w/-]+\?[\w=&.-]*(?:format|output)=csv[\w=&.-]*/g;

// Published Google Sheets that the page's own code reads, such as NN balances.
export const sheetUrls = (html: string): string[] => [...new Set(html.match(SHEET_CSV) ?? [])];

// Runs before the page's own code.
const addScript = (html: string, code: string) => html.replace(/<head[^>]*>/i, (head) => `${head}<script>${code}</script>`);

// Google refuses these requests from a sandboxed page, so the page is handed what the server read.
export function provideSheets(html: string, sheets: Record<string, string>): string {
  if (Object.keys(sheets).length === 0) return html;
  const data = JSON.stringify(sheets).replaceAll("<", "\\u003c");
  const code = `(() => { const sheets = ${data}, get = window.fetch; window.fetch = (url, ...rest) => `
    + "Object.hasOwn(sheets, String(url)) ? Promise.resolve(new Response(sheets[String(url)])) : get(url, ...rest); })()";
  return addScript(html, code);
}

// Browsers block navigator.clipboard on a sandboxed page, so its "copy link" buttons use the older way to copy.
export function provideCopying(html: string): string {
  if (!html.includes("clipboard.writeText")) return html;
  return addScript(html, `if (navigator.clipboard) navigator.clipboard.writeText = async (text) => {
  const box = document.createElement("textarea");
  box.value = text;
  box.style.cssText = "position:fixed;opacity:0";
  document.body.append(box);
  box.focus({ preventScroll: true });
  box.select();
  const copied = document.execCommand("copy");
  box.remove();
  if (!copied) throw new Error("Copying failed");
};`);
}
