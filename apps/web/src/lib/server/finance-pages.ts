import "server-only";
import { cacheLife } from "next/cache";
import { embedImages, localImages, pageProblem, pageSlug, provideSheets, sheetUrls } from "@/lib/resources/finance-page";
import { financePageHref } from "@/lib/resources/resource";
import { env } from "./env";
import { supabaseAdmin } from "./supabase-admin";

// Copies finance pages from the finance team's GitHub repos, one way.
// If anything fails, the copy people see now stays in place.

const CHECK_EVERY_MS = 10 * 60_000;
const MAX_IMAGES = 20;

async function github(path: string, accept: string): Promise<Response> {
  const token = env.financeGithubToken;
  const response = await fetch(`https://api.github.com/${path}`, {
    headers: {
      accept,
      "user-agent": "leadership-portal",
      "x-github-api-version": "2022-11-28",
      ...(token && { authorization: `Bearer ${token}` }),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`GitHub ${response.status}`);
  return response;
}

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

type Source = { repo: string; file: string };
type Copy = { html: string; commit_sha: string; changed_at: string };

// The latest version on the repo's main branch, or null when it is the one we have.
async function fetchCopy({ repo, file }: Source, current: string | null): Promise<Copy | null> {
  const commits = await github(`repos/${repo}/commits?path=${encodeURIComponent(file)}&per_page=1`, "application/vnd.github+json");
  const [latest] = (await commits.json()) as { sha: string; commit: { committer: { date: string } } }[];
  if (!latest) throw new Error("The file was not found in the repo");
  if (latest.sha === current) return null;

  const read = (path: string) => github(`repos/${repo}/contents/${encodePath(path)}?ref=${latest.sha}`, "application/vnd.github.raw+json");
  const html = await (await read(file)).text();
  const folder = file.slice(0, file.lastIndexOf("/") + 1);
  const images = new Map<string, Buffer>();
  for (const name of localImages(html).slice(0, MAX_IMAGES)) {
    // A missing image should not hold back the text.
    const image = await read(folder + name).catch(() => null);
    if (image) images.set(name, Buffer.from(await image.arrayBuffer()));
  }
  const complete = embedImages(html, images);
  const problem = pageProblem(complete);
  if (problem) throw new Error(problem);
  return { html: complete, commit_sha: latest.sha, changed_at: latest.commit.committer.date };
}

type Check = { status: "not due" | "unchanged" | "failed" } | { status: "updated"; changedAt: string };

// Looks for a newer version, unless someone already looked in the last 10 minutes. Never throws.
export async function checkFinancePage(slug: string, { evenIfRecent = false } = {}): Promise<Check> {
  try {
    const db = supabaseAdmin();
    const now = Date.now();
    // Marking it checked first means many people opening it at once ask GitHub only once.
    const claim = db.from("finance_pages").update({ checked_at: new Date(now).toISOString() }).eq("slug", slug)
      .lt("checked_at", new Date(evenIfRecent ? now : now - CHECK_EVERY_MS).toISOString());
    const { data: page, error } = await claim.select("repo, file, commit_sha").maybeSingle<Source & { commit_sha: string | null }>();
    if (error) throw error;
    if (!page) return { status: "not due" };

    const copy = await fetchCopy(page, page.commit_sha);
    if (!copy) return { status: "unchanged" };
    const { error: saveError } = await db.from("finance_pages").update(copy).eq("slug", slug);
    if (saveError) throw saveError;
    return { status: "updated", changedAt: copy.changed_at };
  } catch (err) {
    console.error(`[finance] checking ${slug} failed`, err);
    return { status: "failed" };
  }
}

// Starts showing a page from GitHub and returns its address here. Only call this for editors.
// A page that cannot be read is not added.
export async function addFinancePage(source: Source, title: string): Promise<{ url: string } | { problem: string }> {
  const db = supabaseAdmin();
  const { data: pages, error } = await db.from("finance_pages").select("slug, repo, file").overrideTypes<(Source & { slug: string })[], { merge: false }>();
  if (error) throw error;
  // Only the GitHub accounts already in use, so a stranger's page cannot be shown as ours.
  const owner = (repo: string) => repo.split("/")[0].toLowerCase();
  if (!pages.some((p) => owner(p.repo) === owner(source.repo))) return { problem: "Use a page from the finance team’s GitHub" };
  const existing = pages.find((p) => p.repo.toLowerCase() === source.repo.toLowerCase() && p.file === source.file);
  if (existing) return { url: financePageHref(existing.slug) };

  let copy: Copy | null;
  try {
    copy = await fetchCopy(source, null);
  } catch (err) {
    console.error("[finance] adding a page failed", err);
    return { problem: "This page couldn’t be read from GitHub. Check that the link opens a finished page on the main branch." };
  }
  const slug = pageSlug(title, pages.map((p) => p.slug));
  const { error: saveError } = await db.from("finance_pages").insert({ slug, ...source, ...copy, checked_at: new Date().toISOString() });
  if (saveError) throw saveError;
  return { url: financePageHref(slug) };
}

// The daily check, for pages nobody opened.
export async function checkAllFinancePages(): Promise<Record<string, Check["status"]>> {
  const { data, error } = await supabaseAdmin().from("finance_pages").select("slug");
  if (error) throw error;
  const result: Record<string, Check["status"]> = {};
  for (const { slug } of data) result[slug] = (await checkFinancePage(slug, { evenIfRecent: true })).status;
  return result;
}

// Shared by everyone for a few minutes, so opening a report does not ask Google each time.
async function readSheet(url: string): Promise<string> {
  "use cache";
  cacheLife("minutes");
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("text/csv")) throw new Error(`Google Sheets ${response.status}`);
  return response.text();
}

// Adds the numbers a report looks up. If a sheet cannot be read, the report shows its own message.
export async function withSheets(html: string): Promise<string> {
  const sheets: Record<string, string> = {};
  await Promise.all(sheetUrls(html).map(async (url) => {
    try {
      sheets[url] = await readSheet(url);
    } catch (err) {
      console.error("[finance] reading a sheet failed", err);
    }
  }));
  return provideSheets(html, sheets);
}
