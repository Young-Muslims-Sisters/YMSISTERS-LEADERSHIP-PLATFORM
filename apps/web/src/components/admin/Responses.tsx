"use client";

import { useMemo, useState } from "react";
import type { ComboOption } from "@/components/form/Combobox";
import { FilterIcon } from "@/components/form/icons";
import { years } from "@/components/directory/ProfileDrawer";
import { PageTitle } from "@/components/ui/AppShell";
import { Dialog } from "@/components/ui/Dialog";
import { Badge, Facts, SearchBox, Section, Toolbar, ToolbarButton, type Tone } from "@/components/ui/display";
import { FilterDialog } from "@/components/ui/FilterDialog";
import { Pagination, usePaged } from "@/components/ui/Pagination";
import { SortMenu } from "@/components/ui/SortMenu";
import type { EmailStatus, Response } from "@/lib/admin/types";
import { positionLabel } from "@/lib/directory/types";
import { DashboardGuide } from "./DashboardGuide";
import { DeletePerson } from "./DeletePerson";
import { SetYmEmail } from "./SetYmEmail";

const EMAIL: Record<EmailStatus, { label: string; tone: Tone }> = {
  queued: { label: "Queued", tone: "yellow" },
  sending: { label: "Sending", tone: "yellow" },
  sent: { label: "Sent", tone: "green" },
  failed: { label: "Failed", tone: "red" },
  no_route: { label: "No route", tone: "red" },
};

const FIELDS = [
  { key: "email", label: "SRC email" },
  { key: "location", label: "SR / Region" },
  { key: "involvement", label: "Involvement" },
  { key: "ymEmail", label: "YM email" },
] as const;
type Key = (typeof FIELDS)[number]["key"];
const NO_FILTERS: Record<Key, string[]> = { email: [], location: [], involvement: [], ymEmail: [] };

const SORTS = { newest: "Newest first", oldest: "Oldest first", name: "Name (A to Z)" } as const;

const value = (r: Response, key: Key) =>
  key === "email" ? EMAIL[r.emailStatus].label
    : key === "location" ? (r.location ?? "None")
      : key === "ymEmail" ? (r.needsYmEmail ? "Needs one" : "Has one or not asked")
        : r.involvement;
const roleNames = (r: Response) => r.current.map((c) => c.short).join(", ") || r.involvement;
const date = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

type Props = { responses: Response[]; profileCount: number; cycleYear: number };

export function Responses({ responses, profileCount, cycleYear }: Props) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");
  // By id, so the drawer shows fresh data after IT changes something.
  const [openId, setOpenId] = useState<string | null>(null);

  // One row per person: their latest response. Earlier ones are shown in the drawer.
  const { rows, history } = useMemo(() => {
    const history = new Map<string, Response[]>();
    for (const r of responses) history.set(r.userId, [...(history.get(r.userId) ?? []), r]);
    return { rows: [...history.values()].map((list) => list[0]), history };
  }, [responses]);

  const options = useMemo(
    () => Object.fromEntries(FIELDS.map(({ key }) => [key, [...new Set(rows.map((r) => value(r, key)))].sort().map((v) => ({ value: v, label: v }))])) as Record<Key, ComboOption[]>,
    [rows],
  );
  const results = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const found = rows.filter((r) => {
      const text = [r.name, r.email, r.location, r.neighborNet, ...r.current.flatMap((c) => [c.short, c.name])].join(" ").toLowerCase();
      return (
        words.every((w) => text.includes(w)) &&
        FIELDS.every(({ key }) => filters[key].length === 0 || filters[key].includes(value(r, key)))
      );
    });
    if (sort === "name") return found.sort((a, b) => a.name.localeCompare(b.name));
    return sort === "oldest" ? found.reverse() : found;
  }, [rows, search, filters, sort]);

  const { visible, pagination } = usePaged(results, JSON.stringify([search, filters, sort]));
  const issues = rows.filter((r) => r.emailStatus === "failed" || r.emailStatus === "no_route").length;
  const needYmEmail = rows.filter((r) => r.needsYmEmail).length;
  const open = openId ? (history.get(openId)?.[0] ?? null) : null;
  const filterCount = FIELDS.filter(({ key }) => filters[key].length > 0).length;

  return (
    <>
      <PageTitle aside={<DashboardGuide />} subtitle={`Manage ${cycleYear} leadership submissions and SRC notifications.`}>IT Dashboard</PageTitle>
      <dl className="mt-5 grid grid-cols-2 gap-2 sm:mt-6 sm:gap-4 lg:grid-cols-4">
        {([["Leadership profiles", profileCount], [`${cycleYear} forms submitted`, `${rows.length} / ${profileCount}`], ["Notification issues", issues], ["Need a YM email", needYmEmail]] as const).map(([label, n]) => (
          <div key={label} className={`flex flex-col justify-between rounded-xl border p-3 sm:p-4 ${
            label === "Need a YM email" && n ? "border-[#c9b6e8] bg-[#f4effb]" : "border-sage-300 bg-white"
          }`}>
            <dt className="text-[12px] leading-snug text-muted sm:text-[13px]">{label}</dt>
            <dd className="mt-1 text-[18px] font-bold sm:text-[24px] text-forest-950">{n}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-8 font-display text-[18px] leading-normal text-forest-950 uppercase sm:text-[22px]">{cycleYear} Responses</h2>
      <p className="text-[13px] text-muted">Accepted submissions update the directory automatically. SRCs receive an informational email.</p>
      <div className="mt-4 mb-4 flex flex-col gap-3 md:flex-row">
        <SearchBox aria-label="Search responses" placeholder="Search names, roles, regions…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Toolbar>
          <ToolbarButton icon={<FilterIcon />} count={filterCount} onClick={() => setFiltering(true)}>Filter</ToolbarButton>
          <SortMenu options={SORTS} value={sort} onChange={setSort} />
        </Toolbar>
      </div>

      <div className="md:overflow-x-auto md:rounded-xl md:border md:border-sage-300 md:bg-white">
        <table className="w-full text-left text-[13px] max-md:block md:min-w-[800px]">
          <thead className="bg-mint-50 text-forest-950 max-md:sr-only">
            <tr>{["Name", "Leadership role", "SR / Region", "Submitted", "SRC email", "Flags"].map((h) => <th key={h} scope="col" className="px-4 py-4">{h}</th>)}</tr>
          </thead>
          <tbody className="max-md:grid max-md:gap-3">
            {visible.map((r) => (
              <tr key={r.id} className="relative border-t border-line hover:bg-mint-25 max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:gap-x-3 max-md:gap-y-2 max-md:rounded-2xl max-md:border max-md:border-sage-200 max-md:bg-white max-md:p-4 max-md:shadow-sm md:[&>td]:px-4 md:[&>td]:py-3.5">
                <td className="max-md:col-start-1 max-md:row-start-1">
                  <button type="button" onClick={() => setOpenId(r.userId)} className="text-left font-semibold text-forest-950 after:absolute after:inset-0 max-md:text-[16px]">{r.name}</button>
                  {history.get(r.userId)!.length > 1 && (
                    <span className="block text-[12px] text-muted">{history.get(r.userId)!.length} responses</span>
                  )}
                </td>
                <td className="max-md:col-start-1 max-md:row-start-2">{roleNames(r)}</td>
                <td className="max-md:col-start-1 max-md:row-start-3 max-md:text-muted">{r.location ?? "—"}</td>
                <td className="whitespace-nowrap max-md:col-start-2 max-md:row-start-3 max-md:text-right max-md:text-muted">{date(r.submittedAt)}</td>
                <td className="max-md:col-start-2 max-md:row-start-1 max-md:self-start max-md:text-right"><Badge tone={EMAIL[r.emailStatus].tone}>{EMAIL[r.emailStatus].label}</Badge></td>
                <td className={`max-md:col-span-2 max-md:row-start-4 ${r.possibleDuplicate || r.needsYmEmail ? "" : "max-md:hidden"}`}>
                  <span className="flex flex-wrap gap-1.5">
                    {r.needsYmEmail && <Badge tone="purple">Needs YM email</Badge>}
                    {r.possibleDuplicate && <Badge tone="yellow">Possible duplicate</Badge>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {results.length === 0 && <p className="p-8 text-center text-[14px] text-muted">No responses match.</p>}
      </div>
      <Pagination {...pagination} />

      {filtering && (
        <FilterDialog title="Filter responses" fields={FIELDS} options={() => options} value={filters} onClose={() => setFiltering(false)}
          onApply={(v) => {
            setFilters(v);
            setFiltering(false);
          }} />
      )}
      {open && <ResponseDrawer response={open} earlier={history.get(open.userId)!.slice(1)} onClose={() => setOpenId(null)} />}
    </>
  );
}

function ResponseDrawer({ response: r, earlier, onClose }: { response: Response; earlier: Response[]; onClose: () => void }) {
  const positions = (list: Response["current"]) => list.map((p) => [[positionLabel(p), years(p)].filter(Boolean).join(", "), p.description].filter(Boolean).join(": ")).join("\n");
  return (
    <Dialog title={r.name} variant="drawer" onClose={onClose}>
      <p className="text-[13px] text-muted">Submitted {date(r.submittedAt)}{earlier.length > 0 && " (latest)"}. Contains private answers.</p>
      {r.possibleDuplicate && (
        <p className="mt-3 rounded-lg bg-sand p-3 text-[13px]">Someone with this name already has a profile under another email. Check whether they are the same person.</p>
      )}
      <Section title="SRC email" warm>
        <Badge tone={EMAIL[r.emailStatus].tone}>{EMAIL[r.emailStatus].label}</Badge>
        <div className="mt-3"><Facts rows={[["Recipient", r.emailRecipient], ["Last error", r.emailError]]} /></div>
      </Section>
      {r.needsYmEmail && <SetYmEmail key={r.userId} userId={r.userId} />}
      <Section title="Personal & contact">
        <Facts rows={[["Email", r.email], ["YM email", r.ymEmail], ["Phone", r.phone], ["Mailing address", r.address], ["Date of birth", r.birthday], ["Ethnicity", r.ethnicity.join(", ")], ["State", r.state], ["SR / Region", r.location], ["NeighborNet", r.neighborNet]]} />
      </Section>
      <Section title="YM involvement">
        <Facts rows={[["Involvement", r.involvement], ["Joined YM", r.joinedYear], ["Current", positions(r.current)], ["Previous", positions(r.previous)]]} />
      </Section>
      <Section title="Skills & background">
        <Facts rows={[
          ["Skills", r.skills.join(", ")], ["YM interests", r.interests.join(", ")], ["Status", r.educationStatus.join(", ")],
          ["Schools", r.schools.join(", ")], ["Fields of study", r.fieldsOfStudy.join(", ")], ["Occupation", r.occupation],
          ["Organizations", r.organizations.join("\n")], ["Anything else", r.anythingElse],
        ]} />
      </Section>
      {earlier.length > 0 && (
        <Section title="Earlier responses">
          <p className="mb-2 text-[13px] text-muted">The same person submitted before. The directory uses the latest response.</p>
          <ul className="grid gap-2 text-[13px]">
            {earlier.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3">
                <span>{date(e.submittedAt)}</span>
                <span className="flex items-center gap-2 text-muted">SRC email <Badge tone={EMAIL[e.emailStatus].tone}>{EMAIL[e.emailStatus].label}</Badge></span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <DeletePerson userId={r.userId} name={r.name} responses={earlier.length + 1} onDeleted={onClose} />
    </Dialog>
  );
}
