import assert from "node:assert/strict";
import { test } from "node:test";
import { checkResource, compareResources, detectKind, searchResources, type Kind, type Resource, type ResourceValues } from "./resource.ts";

const resource = (title: string, slug = "policies", name = "Policies", kind: Kind = "google_doc"): Resource =>
  ({ id: title, title, url: "https://example.test", kind, category: { slug, name }, updatedOn: null, isPinned: false });
const titles = (list: Resource[]) => list.map((r) => r.title);

const list = [
  resource("NN Safety Guidelines", "safety", "Safety Guidelines", "word"),
  resource("NeighborNet Muhasabah Guide", "annual-planning", "Annual Planning & Muhasabah"),
  resource("(Sub)Region Muhasabah Guide", "annual-planning", "Annual Planning & Muhasabah"),
  resource("YM SubRegional Coordinator Handbook"),
  resource("Annual Report 2024", "reports", "Reports", "pdf"),
  resource("Annual Report 2025", "reports", "Reports", "pdf"),
];

test("search matches the start of words in the title, category and type", () => {
  assert.deepEqual(titles(searchResources(list, "muhas guide")), ["NeighborNet Muhasabah Guide", "(Sub)Region Muhasabah Guide"]);
  assert.deepEqual(titles(searchResources(list, "word doc")), ["NN Safety Guidelines"]);
  assert.deepEqual(searchResources(list, "uhasabah"), []);
  assert.equal(searchResources(list, "  ").length, list.length);
});

test("short forms and full names find each other", () => {
  assert.deepEqual(titles(searchResources(list, "nn")), ["NN Safety Guidelines", "NeighborNet Muhasabah Guide"]);
  assert.deepEqual(titles(searchResources(list, "neighbornet safety")), ["NN Safety Guidelines"]);
  assert.deepEqual(titles(searchResources(list, "src")), ["YM SubRegional Coordinator Handbook"]);
  assert.deepEqual(titles(searchResources(list, "sr muhasabah")), ["(Sub)Region Muhasabah Guide"]);
});

test("resources go by category then title, and reports newest first", () => {
  assert.deepEqual(titles([...list].reverse().sort(compareResources)), [
    "(Sub)Region Muhasabah Guide", "NeighborNet Muhasabah Guide", "YM SubRegional Coordinator Handbook",
    "Annual Report 2025", "Annual Report 2024", "NN Safety Guidelines",
  ]);
});

test("the type comes from the link when the link says", () => {
  const kinds: [string, Kind | null][] = [
    ["https://docs.google.com/document/d/x/edit", "google_doc"],
    ["https://docs.google.com/spreadsheets/d/x/edit", "google_sheet"],
    ["https://docs.google.com/forms/d/e/x/viewform", "google_form"],
    ["https://drive.google.com/drive/folders/x", "drive_folder"],
    ["https://drive.google.com/file/d/x/view", null],
    ["https://www.jotform.com/form/1", "form"],
    ["https://example.test/report.pdf", "pdf"],
    ["https://example.test/", "web_page"],
    ["/resources/finance/nn-handbook", "web_page"],
    ["not a link", null],
  ];
  for (const [link, kind] of kinds) assert.equal(detectKind(link), kind, link);
});

const valid: ResourceValues = { url: " https://example.test/a ", title: " Guide ", kind: "pdf", category: "policies", updatedOn: "", isPinned: false };

test("a complete resource passes and is trimmed", () => {
  const { data } = checkResource(valid);
  assert.deepEqual([data?.url, data?.title], ["https://example.test/a", "Guide"]);
});

test("each missing or unsafe answer gets its own message", () => {
  const { errors } = checkResource({ ...valid, url: "javascript:alert(1)", title: " ", kind: "", category: "", updatedOn: "soon" });
  assert.deepEqual(Object.keys(errors ?? {}).sort(), ["category", "kind", "title", "updatedOn", "url"]);
  for (const url of ["http://example.test", "https://", "//example.test", "/admin", "/resources/../admin"]) {
    assert.ok(checkResource({ ...valid, url }).errors?.url, url);
  }
});
