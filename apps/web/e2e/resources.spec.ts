import { expect, test, type Page } from "@playwright/test";

// Resources: finding, editing, and the finance handbook. Works with any resources already in the local database.

const SHOTS = process.env.E2E_SCREENSHOT_DIR;
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/resources-${test.info().project.name}-${name}.png` });
}

async function signIn(page: Page, account: "Test member" | "Test IT admin", path: string) {
  await page.goto(path);
  await page.getByRole("button", { name: account }).click();
  await expect(page).toHaveURL(path);
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
}
// A list on large screens, a dropdown on small ones.
async function choose(page: Page, category: string) {
  await expect(page.getByRole("table")).toBeVisible(); // Loaded, so one of the two is showing.
  const dropdown = page.getByRole("combobox", { name: "Category" });
  if (!(await dropdown.isVisible())) return page.getByRole("group", { name: "Categories" }).getByRole("button", { name: category }).click();
  const label = await dropdown.locator("option", { hasText: category }).textContent();
  await dropdown.selectOption({ label: label! });
}
const rows = (page: Page) => page.getByRole("table").getByRole("row");

test("members browse, search and choose categories, but cannot edit", async ({ page }) => {
  await signIn(page, "Test member", "/resources");
  await expect(page.getByRole("heading", { name: "Resources", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add a resource" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Edit / })).toHaveCount(0);
  await shot(page, "01-all");

  const search = page.getByRole("searchbox", { name: "Search resources" });
  await search.fill("neighbornet finances");
  await expect(rows(page)).toHaveCount(2); // The heading row and the handbook.
  await search.fill("zzzz");
  await expect(page.getByText("No resources match “zzzz”.")).toBeVisible();
  await page.getByRole("button", { name: "Show all resources" }).click();
  await expect(search).toHaveValue("");

  // Reports and Finance are in the same list as every other category.
  await choose(page, "Reports");
  await expect(page).toHaveURL("/resources?category=reports");
  await expect(rows(page).nth(1)).toContainText("Annual Report 2025");
  await expect(rows(page).nth(2)).toContainText("Annual Report 2024");
  await shot(page, "02-reports");
  await choose(page, "Finance");
  await expect(page.getByRole("link", { name: /^Open .*Finances Handbook/ }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: /^Open .*Finances Handbook/ }).first()).toBeVisible();
  await expect(page.getByRole("table").getByText("Annual Report 2025")).toHaveCount(0);
  await shot(page, "03-finance");
});

test("a finance page opens inside the portal, isolated, and links to sections", async ({ page }) => {
  await signIn(page, "Test member", "/resources");
  await choose(page, "Finance");
  await page.getByRole("link", { name: /^Open .*Finances Handbook/ }).first().click();
  await expect(page).toHaveURL(/\/resources\/finance\/[a-z-]+$/);
  const address = new URL(page.url()).pathname;
  await expect(page.frameLocator("iframe").getByRole("heading", { level: 1 })).toBeVisible();
  await shot(page, "04-handbook");
  await expect(page.getByRole("link", { name: "Finance", exact: true })).toHaveAttribute("href", "/resources?category=finance");

  // Its code cannot reach the portal's cookies or page.
  const frame = page.frames().find((f) => f.url().includes("/content"))!;
  expect(await frame.evaluate(() => { try { return document.cookie; } catch { return "blocked"; } })).toBe("blocked");
  expect(await frame.evaluate(() => { try { return window.parent.document.title; } catch { return "blocked"; } })).toBe("blocked");

  // The address of the bare page leads back into the portal, at the same section.
  const section = await frame.evaluate(() => [...document.querySelectorAll("a[href^='#']")].at(-1)!.getAttribute("href")!);
  await page.goto(`${address}/content${section}`);
  await expect(page).toHaveURL(address + section);
  await expect(page.frameLocator("iframe").locator(section)).toBeInViewport();

  await page.goto("/resources/finance/not-a-page");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("editors add, change and remove a resource", async ({ page }) => {
  const name = `E2E guide ${test.info().project.name} ${Date.now()}`;
  const link = `https://docs.google.com/document/d/${name.replaceAll(" ", "-")}/edit`;
  await signIn(page, "Test IT admin", "/resources");
  const search = page.getByRole("searchbox", { name: "Search resources" });

  await page.getByRole("button", { name: "Add a resource" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Add resource" }).click();
  await expect(dialog.getByText("Enter a full link that starts with https://")).toBeVisible();
  await expect(dialog.getByText("Choose a category")).toBeVisible();
  await dialog.getByLabel(/^Link/).fill(link);
  await expect(dialog.getByLabel(/^Type/)).toHaveValue("google_doc");
  await dialog.getByLabel(/^Title/).fill(name);
  await dialog.getByLabel(/^Category/).selectOption({ label: "Policies" });
  await shot(page, "05-add");
  await dialog.getByRole("button", { name: "Add resource" }).click();
  await expect(dialog).toHaveCount(0);
  await search.fill(name);
  await expect(rows(page)).toHaveCount(2);

  // The same link is refused, and what was typed stays.
  await page.getByRole("button", { name: "Add a resource" }).click();
  await dialog.getByLabel(/^Link/).fill(link);
  await dialog.getByLabel(/^Title/).fill("Copy");
  await dialog.getByLabel(/^Category/).selectOption({ label: "Policies" });
  await dialog.getByRole("button", { name: "Add resource" }).click();
  await expect(dialog.getByText("This link is already in Resources")).toBeVisible();
  await expect(dialog.getByLabel(/^Title/)).toHaveValue("Copy");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await dialog.getByLabel(/^Title/).fill(`${name} v2`);
  await dialog.getByLabel(/^Last updated/).fill("2026-12-01");
  await dialog.getByLabel("Pin to the top").check();
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(rows(page).nth(1)).toContainText(`${name} v2`);
  // Pinned resources show above the list while nothing is searched.
  await search.fill("");
  await expect(page.getByRole("region", { name: "Pinned" }).getByRole("link", { name: `${name} v2` })).toBeVisible();
  await search.fill(name);

  await page.getByRole("button", { name: `Edit ${name} v2` }).click();
  await dialog.getByRole("button", { name: "Remove" }).click();
  await shot(page, "06-remove");
  await dialog.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(/No resources match/)).toBeVisible();
});

test("signed-out visitors are asked to sign in", async ({ page }) => {
  await page.goto("/resources/finance/nn-handbook");
  await expect(page).toHaveURL("/login?next=/resources/finance/nn-handbook");
  // A link to one category still opens it after signing in.
  await page.goto("/resources?category=finance");
  await page.getByRole("button", { name: "Test member" }).click();
  await expect(page).toHaveURL("/resources?category=finance");
  await expect(page.getByRole("link", { name: /^Open .*Finances Handbook/ }).first()).toBeVisible();
});
