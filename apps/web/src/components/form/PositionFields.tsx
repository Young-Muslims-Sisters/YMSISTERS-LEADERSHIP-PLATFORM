import type { ReferenceData } from "@/lib/form/reference-types";
import { TEAM_TITLES, type TeamTitle } from "@/lib/form/schema";
import { Combobox } from "./Combobox";
import { FieldError, Label, TextField, inputClass } from "./fields";
import { PositionSelect } from "./PositionSelect";
import { describe } from "./screens/shared";

export type PositionValue = {
  position: string | null; teamTitle: TeamTitle | null; titleDetail: string; description: string;
};

const TITLE_OPTIONS = Object.entries(TEAM_TITLES).map(([value, label]) => ({ value, label }));

type Props = {
  id: string;
  label: string;
  value: PositionValue;
  onChange: (patch: Partial<PositionValue>) => void;
  reference: ReferenceData;
  required?: boolean;
  err: (field: keyof PositionValue) => string | undefined;
};

// A position, then for a team, the person's position on it.
export function PositionFields({ id, label, value, onChange, reference, required, err }: Props) {
  const isTeam = value.position?.startsWith("team:") ?? false;
  const detailLabel = value.teamTitle === "lead" ? "What do you lead?" : "Your title";

  return (
    <div className="grid gap-4">
      <PositionSelect id={`${id}-position`} label={label} required={required} value={value.position} reference={reference}
        error={err("position")}
        onChange={(position) => onChange({ position, teamTitle: null, titleDetail: "" })} />

      {isTeam && (
        <div>
          <Label id={`${id}-teamTitle-label`} htmlFor={`${id}-teamTitle`} required={required}>Your position on the team</Label>
          <Combobox id={`${id}-teamTitle`} labelledBy={`${id}-teamTitle-label`} options={TITLE_OPTIONS}
            selected={TITLE_OPTIONS.find((o) => o.value === value.teamTitle) ?? null}
            onSelect={(o) => onChange({ teamTitle: (o?.value as TeamTitle | undefined) ?? null, titleDetail: "" })}
            placeholder="Chair, Co-Chair, Lead or Member" invalid={!!err("teamTitle")}
            describedBy={describe(`${id}-teamTitle`, err("teamTitle"))} />
          <FieldError id={`${id}-teamTitle-error`} message={err("teamTitle")} />
        </div>
      )}

      {isTeam && (value.teamTitle === "lead" || value.teamTitle === "other") && (
        <TextField id={`${id}-titleDetail`} label={detailLabel} required maxLength={100}
          placeholder={value.teamTitle === "lead" ? "e.g. Logistics" : "e.g. Secretary"}
          value={value.titleDetail} onChange={(e) => onChange({ titleDetail: e.target.value })} error={err("titleDetail")} />
      )}
    </div>
  );
}

// Optional: what the person does (or did) in a position.
export function DescriptionField({ id, value, onChange, past }: { id: string; value: string; onChange: (v: string) => void; past?: boolean }) {
  return (
    <div>
      <Label htmlFor={id}>{past ? "What did you do in this role?" : "What do you do in this role?"}</Label>
      <textarea id={id} rows={3} maxLength={1000} value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={past ? "Projects, events or anything you’re proud of" : "Your responsibilities, projects or events"}
        className={`${inputClass} h-auto min-h-[90px] resize-y py-3`} />
    </div>
  );
}

// "Conferences (YMC) · Logistics Lead". Used on the review screen.
export function positionDetail(p: PositionValue): string | null {
  if (!p.teamTitle) return null;
  if (p.teamTitle === "lead") return p.titleDetail ? `${p.titleDetail} Lead` : "Lead";
  if (p.teamTitle === "other") return p.titleDetail || null;
  return TEAM_TITLES[p.teamTitle];
}
