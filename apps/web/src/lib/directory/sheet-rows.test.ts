import assert from "node:assert/strict";
import { test } from "node:test";
import { SHEET_HEADER, sheetRows } from "./sheet-rows.ts";
import { birthdayLabel, type Person } from "./types.ts";

function person(first: string, location: string | null, more: Partial<Person> = {}): Person {
  return {
    id: first, firstName: first, lastName: "Example", email: `${first}@example.org`, ymEmail: null, phone: null, birthday: null, joinedYear: null,
    state: null, location, neighborNet: null, status: null, current: [], previous: [],
    tags: { skill: [], interest: [], school: [], field_of_study: [], occupation: [], organization: [] },
    organizations: [], private: null, ...more,
  };
}

test("birthday shows month and day only", () => {
  assert.equal(birthdayLabel(3, 16), "March 16");
  assert.equal(birthdayLabel(null, 16), null);
  assert.equal(birthdayLabel(13, 1), null);
});

test("header first, then people by SR / Region and name, with no location last", () => {
  const rows = sheetRows([person("Zara", "Virginia"), person("Amal", null), person("Bina", "Virginia"), person("Dana", "Chicago")]);
  assert.deepEqual(rows[0], [...SHEET_HEADER]);
  assert.deepEqual(rows.slice(1).map((r) => r[0]), ["Dana Example", "Bina Example", "Zara Example", "Amal Example"]);
});

test("each row lines up with the header and never carries an address", () => {
  const rows = sheetRows([person("Amal", "Chicago", {
    ymEmail: "amal@ymsisters.com", phone: "555-0100", birthday: "March 16", joinedYear: 2019, status: "Cloud",
    current: [{ short: "SRC", name: "Subregional Coordinator (SRC)", kind: "role", detail: null, description: null, place: null, fromYear: null, toYear: null }],
    previous: [
      { short: "NNC", name: "NeighborNet Coordinator (NNC)", kind: "role", detail: null, description: null, place: null, fromYear: 2023, toYear: 2025 },
      { short: "SRS", name: "SubRegional Shura", kind: "role", detail: null, description: null, place: null, fromYear: 2026, toYear: 2026 },
      { short: "Media", name: "Media Team", kind: "team", detail: "Lead", description: null, place: null, fromYear: null, toYear: null },
    ],
    tags: { skill: ["Design", "Finance"], interest: ["Media"], school: [], field_of_study: [], occupation: [], organization: [] },
    private: { ymEmailStatus: "has", address: "1 Main St" },
  })]);
  const row = Object.fromEntries(SHEET_HEADER.map((h, i) => [h, rows[1][i]]));
  assert.equal(row["Current roles"], "Subregional Coordinator (SRC)");
  assert.equal(row["Previous roles"], "NeighborNet Coordinator (NNC), 2023–2025; SubRegional Shura, 2026; Media Team · Lead");
  assert.equal(row["Birthday"], "March 16");
  assert.equal(row["Joined YM"], "2019");
  assert.equal(row["Skills"], "Design; Finance");
  assert.equal(row["Cloud status"], "Cloud");
  assert.ok(!rows[1].includes("1 Main St"));
  assert.equal(rows[1].length, SHEET_HEADER.length);
});
