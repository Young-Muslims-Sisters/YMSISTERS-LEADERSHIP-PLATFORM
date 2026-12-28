import assert from "node:assert/strict";
import { test } from "node:test";
import { embedImages, githubPage, localImages, pageProblem, pageSlug, provideSheets, sheetUrls, provideCopying } from "./finance-page.ts";

test("only a complete web page can replace the current copy", () => {
  assert.equal(pageProblem("<!DOCTYPE html>\n<html lang=\"en\"><body>Hi</body></html>\n"), null);
  for (const html of ["", "Not found", "<html><body>cut off"]) assert.ok(pageProblem(html));
  assert.ok(pageProblem(`<html>${"x".repeat(3_000_000)}</html>`));
});

test("images next to the page are placed inside it, and others are left alone", () => {
  const html = '<img class="a" src="logo.svg"><img src="./img/b.PNG" alt=""><img src="logo.svg"><img src="gone.png">'
    + '<img src="https://ym.test/c.png"><img src="data:image/png;base64,AA=="><img src="../secret.png"><img src="/d.png">';
  assert.deepEqual(localImages(html), ["logo.svg", "img/b.PNG", "gone.png"]);
  const embedded = embedImages(html, new Map([["logo.svg", Buffer.from("<svg/>")], ["img/b.PNG", Buffer.from("b")]]));
  assert.equal(embedded, html
    .replaceAll('src="logo.svg"', 'src="data:image/svg+xml;base64,PHN2Zy8+"')
    .replace('src="./img/b.PNG"', 'src="data:image/png;base64,Yg=="'));
});

test("only Google Sheets data links are read, and their data cannot break the page", () => {
  const url = "https://docs.google.com/spreadsheets/d/e/2PACX-1_a/pub?gid=1&single=true&output=csv";
  const html = `<html><head lang="en"><title>x</title></head><a href="https://docs.google.com/spreadsheets/d/abc/edit?gid=2">y</a>`
    + `<script>fetch('${url}'); fetch("https://ym.test/a?output=csv")</script></html>`;
  assert.deepEqual(sheetUrls(html), [url]);
  assert.equal(provideSheets(html, {}), html);
  const page = provideSheets(html, { [url]: "a,$&</script><b>" });
  assert.ok(page.startsWith('<html><head lang="en"><script>'));
  assert.ok(page.includes("a,$&\\u003c/script>\\u003cb>"));
});

test("a GitHub link names the repo and file, on the main branch only", () => {
  assert.deepEqual(githubPage("https://github.com/owner/my-repo/blob/main/q3%20report.html?raw=1"), { repo: "owner/my-repo", file: "q3 report.html" });
  for (const link of ["https://github.com/owner/repo/blob/draft/a.html", "https://github.com/owner/repo", "https://github.com.ym.test/o/r/blob/main/a.html", "https://github.com/o/r/blob/main/%E0.html"]) {
    assert.equal(githubPage(link), null);
  }
});

test("a finance page's address comes from its title and is never reused", () => {
  assert.equal(pageSlug("FY26 Q3 Finance Report", []), "fy26-q3-finance-report");
  assert.equal(pageSlug("Report!", ["report", "report-2"]), "report-3");
});

test("only pages that copy links get the copying script, ahead of their own code", () => {
  const plain = "<html><head></head><body></body></html>";
  assert.equal(provideCopying(plain), plain);
  const page = "<html><head><script>navigator.clipboard.writeText('x')</script></head></html>";
  assert.match(provideCopying(page), /<head><script>if \(navigator\.clipboard\)[\s\S]*<\/script><script>navigator/);
});
