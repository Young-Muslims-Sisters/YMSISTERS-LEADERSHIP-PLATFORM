// Directory data sent to the browser. Birthday is month and day only; never the year, ethnicity or raw answers.

export type Position = {
  // "SRC" for "Subregional Coordinator (SRC)"; otherwise the full name.
  short: string;
  name: string;
  kind: "role" | "team";
  // Position on a team (e.g. "Logistics Lead"), or a shura portfolio from earlier submissions.
  detail: string | null;
  // What they did, for previous positions.
  description: string | null;
  place: string | null;
  fromYear: number | null;
  toYear: number | null;
};

export type TagKind = "skill" | "interest" | "school" | "field_of_study" | "occupation" | "organization";

export type Person = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  ymEmail: string | null;
  phone: string | null;
  // "March 16". The year is IT only.
  birthday: string | null;
  // The year they joined YM.
  joinedYear: number | null;
  state: string | null;
  location: string | null;
  neighborNet: string | null;
  // Null when this person has not submitted the current year's form.
  status: "Active" | "Cloud" | null;
  current: Position[];
  previous: Position[];
  tags: Record<TagKind, string[]>;
  organizations: { name: string; role: string | null; details: string | null }[];
  // Mailing address. Only filled in for IT and the National Shura.
  private: PrivateDetails | null;
};

export type PrivateDetails = { ymEmailStatus: string | null; address: string | null };

export const YM_EMAIL_STATUS: Record<string, string> = { has: "Has one", needs: "Needs one created" };

// "SubRegional Shura · Tarbiyyah"
export const positionLabel = (p: Pick<Position, "name" | "detail">) => (p.detail ? `${p.name} · ${p.detail}` : p.name);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// "March 16", or null when either part is missing.
export function birthdayLabel(month: number | null, day: number | null): string | null {
  return month && day && month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${day}` : null;
}

export const fullName = (p: Pick<Person, "firstName" | "lastName">) => `${p.firstName} ${p.lastName}`;

// Role pills: current positions, or the most recent past one.
export function pills(p: Person): string[] {
  if (p.current.length > 0) return p.current.map((c) => c.short);
  return p.previous.length > 0 ? [`Former ${p.previous[0].short}`] : [];
}
