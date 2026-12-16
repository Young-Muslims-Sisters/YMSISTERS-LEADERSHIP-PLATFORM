import { useMemo, useState } from "react";
import { US_STATES } from "@/lib/form/options";
import type { ReferenceData } from "@/lib/form/reference-types";
import { Combobox, type ComboOption } from "../Combobox";
import { Card, CardTitle, FieldError, Label, TextField } from "../fields";
import { describe, expansionRegion, locationOptions, NOT_LISTED, type ScreenProps } from "./shared";

export function LocationScreen({ values, set, err, reference }: ScreenProps & { reference: ReferenceData }) {
  const expansion = expansionRegion(reference);
  const locOptions = useMemo(() => [...locationOptions(reference), ...(expansion ? [NOT_LISTED] : [])], [reference, expansion]);
  const locationValue = values.locationOther !== null ? NOT_LISTED.value : values.location && `${values.location.kind}:${values.location.id}`;
  const selectedLoc = locOptions.find((o) => o.value === locationValue) ?? null;

  // Shown when someone opens NeighborNet before choosing an SR / Region.
  const [needsLocation, setNeedsLocation] = useState(false);
  const locationError = err("location") ?? (needsLocation && !values.location ? "Please select your SR / Region first" : undefined);

  const parentId = values.location?.id;
  const nnOptions = useMemo<ComboOption[]>(
    () => [
      ...reference.neighborNets
        .filter((n) => n.parentId === parentId)
        .map((n) => ({ value: n.id, label: n.label, group: n.state ?? undefined }))
        // NeighborNets in the person's own state come first.
        .sort((a, b) => Number(b.group === values.state) - Number(a.group === values.state)),
      NOT_LISTED,
    ],
    [parentId, reference, values.state],
  );
  const nnValue = values.neighborNetOther !== null ? NOT_LISTED.value : values.neighborNetId;
  const selectedNn = nnOptions.find((o) => o.value === nnValue) ?? null;
  const stateOptions = useMemo(() => US_STATES.map((s) => ({ value: s, label: s })), []);

  return (
    <div className="grid gap-5">
      <Card>
        <div className="grid gap-x-[49px] gap-y-6 sm:grid-cols-2">
          <div>
            <Label id="state-label" htmlFor="state" required>State</Label>
            <Combobox id="state" labelledBy="state-label" options={stateOptions}
              selected={stateOptions.find((o) => o.value === values.state) ?? null}
              onSelect={(o) => set("state", o?.value ?? "")} placeholder="Select state"
              invalid={!!err("state")} describedBy={describe("state", err("state"))} />
            <FieldError id="state-error" message={err("state")} />
          </div>
          <div>
            <Label id="location-label" htmlFor="location" required>Subregion (SR) / Region (R)</Label>
            <Combobox id="location" labelledBy="location-label" options={locOptions} selected={selectedLoc}
              onSelect={(o) => {
                const notListed = o?.value === NOT_LISTED.value;
                const [kind, id] = (notListed ? `region:${expansion!.id}` : (o?.value ?? "")).split(":");
                set("location", o ? { kind: kind as "region" | "subregion", id } : null);
                set("locationOther", notListed ? (values.locationOther ?? "") : null);
                set("neighborNetId", null);
                set("neighborNetOther", null);
              }}
              placeholder="Select SR / Region" invalid={!!locationError}
              describedBy={describe("location", locationError)} />
            <p className="mt-1.5 text-[12px] text-muted">Not in a subregion? Choose your region. Don’t see yours? Choose “Not listed” and add your own.</p>
            <FieldError id="location-error" message={locationError} />
            {values.locationOther !== null && (
              <div className="mt-4">
                <TextField id="locationOther" label="Add your SR / Region" required maxLength={100} placeholder="Type your SR / Region"
                  value={values.locationOther} onChange={(e) => set("locationOther", e.target.value)} error={err("locationOther")} />
              </div>
            )}
          </div>
          <div>
            <Label id="neighborNetId-label" htmlFor="neighborNetId">NeighborNet (NN)</Label>
            <Combobox id="neighborNetId" labelledBy="neighborNetId-label" options={nnOptions} selected={selectedNn}
              onSelect={(o) => {
                const notListed = o?.value === NOT_LISTED.value;
                set("neighborNetId", notListed ? null : (o?.value ?? null));
                set("neighborNetOther", notListed ? (values.neighborNetOther ?? "") : null);
              }}
              placeholder={values.location ? "Select NeighborNet" : "Select your SR / Region first"}
              onBlocked={
                values.location
                  ? undefined
                  : () => {
                      setNeedsLocation(true);
                      document.getElementById("location")?.focus();
                    }
              } />
            <p className="mt-1.5 text-[12px] text-muted">Don’t see yours? Choose “Not listed” and add your own.</p>
            {values.neighborNetOther !== null && (
              <div className="mt-4">
                <TextField id="neighborNetOther" label="Add your NeighborNet" required maxLength={100} placeholder="Type your NeighborNet"
                  value={values.neighborNetOther} onChange={(e) => set("neighborNetOther", e.target.value)} error={err("neighborNetOther")} />
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle>Mailing Address</CardTitle>
        <p className="mt-1 text-[13px] text-muted">For special deliveries.</p>
        <div className="mt-4 grid gap-x-[49px] gap-y-6 sm:grid-cols-2">
          <TextField id="addressLine1" label="Street Address" autoComplete="address-line1" placeholder="123 Main St"
            value={values.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} error={err("addressLine1")} />
          <TextField id="addressLine2" label="Apt, Suite, etc." autoComplete="address-line2" placeholder="Apt 4B"
            value={values.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} error={err("addressLine2")} />
          <TextField id="city" label="City" autoComplete="address-level2" placeholder="City"
            value={values.city} onChange={(e) => set("city", e.target.value)} error={err("city")} />
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
            <div className="min-w-0">
              <Label id="addressState-label" htmlFor="addressState">State</Label>
              <Combobox id="addressState" labelledBy="addressState-label" options={stateOptions}
                selected={stateOptions.find((o) => o.value === values.addressState) ?? null}
                onSelect={(o) => set("addressState", o?.value ?? "")} placeholder="State" />
            </div>
            <TextField id="postalCode" label="ZIP Code" autoComplete="postal-code" inputMode="numeric" placeholder="12345"
              value={values.postalCode} onChange={(e) => set("postalCode", e.target.value)} error={err("postalCode")} />
          </div>
        </div>
      </Card>
    </div>
  );
}
