import { fullName, positionLabel, type Person } from "./types.ts";

export const SHEET_HEADER = [
  "Name", "Current roles", "SR / Region", "NeighborNet", "State", "YM Email", "Personal Email", "Phone", "Birthday",
  "Active / Cloud", "Skills", "YM Interests",
] as const;

// The Google Sheet copy of the directory: one row per person, sorted by SR / Region, then name.
// Only what every directory member may see. Never mailing addresses or the year of birth.
export function sheetRows(people: Person[]): string[][] {
  const sorted = [...people].sort((a, b) =>
    Number(!a.location) - Number(!b.location) || (a.location ?? "").localeCompare(b.location ?? "") || fullName(a).localeCompare(fullName(b)));
  return [
    [...SHEET_HEADER],
    ...sorted.map((p) => [
      fullName(p), p.current.map(positionLabel).join("; "), p.location, p.neighborNet, p.state, p.ymEmail, p.email, p.phone,
      p.birthday, p.status, p.tags.skill.join("; "), p.tags.interest.join("; "),
    ].map((v) => v ?? "")),
  ];
}
