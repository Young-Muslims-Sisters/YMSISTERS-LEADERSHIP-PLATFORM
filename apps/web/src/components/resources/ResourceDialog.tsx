"use client";

import { useState, useTransition, type ReactNode } from "react";
import { removeResource, saveResource, type SaveResult } from "@/app/resources/actions";
import { FieldError, inputClass, Label, TextField } from "@/components/form/fields";
import { primaryButton, secondaryButton } from "@/components/ui/buttons";
import { Dialog } from "@/components/ui/Dialog";
import { RemoveDialog } from "@/components/ui/RemoveDialog";
import { githubPage } from "@/lib/resources/finance-page";
import { checkResource, detectKind, isFinancePage, KINDS, type Category, type Kind, type Resource, type ResourceErrors, type ResourceValues } from "@/lib/resources/resource";

type Props = {
  resource: Resource | null; // null adds a new one
  categories: Category[];
  initialCategory: string;
  onClose: () => void;
};

const FAILED: SaveResult = { ok: false, message: "That didn’t work. Please try again." };

export function ResourceDialog({ resource, categories, initialCategory, onClose }: Props) {
  const [values, setValues] = useState<ResourceValues>({
    url: resource?.url ?? "",
    title: resource?.title ?? "",
    kind: resource?.kind ?? "",
    category: resource?.category.slug ?? initialCategory,
    updatedOn: resource?.updatedOn ?? "",
    isPinned: resource?.isPinned ?? false,
  });
  const [errors, setErrors] = useState<ResourceErrors>({});
  const [message, setMessage] = useState<string>();
  const [removing, setRemoving] = useState(false);
  const [pending, startTransition] = useTransition();

  const change = (changes: Partial<ResourceValues>) => {
    setValues((v) => ({ ...v, ...changes }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => !(key in changes))));
  };

  const run = (action: () => Promise<SaveResult>) =>
    startTransition(async () => {
      setMessage(undefined);
      const result = await action().catch(() => FAILED);
      if (result.ok) return onClose();
      setErrors(result.errors ?? {});
      setMessage(result.message);
    });

  const save = () => {
    const checked = checkResource(values);
    if (checked.errors) setErrors(checked.errors);
    else run(() => saveResource(resource?.id ?? null, values));
  };

  if (resource && removing) {
    return (
      <RemoveDialog title="Remove this resource?" pending={pending} message={message}
        onRemove={() => run(() => removeResource(resource.id))} onCancel={() => setRemoving(false)} onClose={onClose}>
        <strong className="font-semibold text-forest-950">{resource.title}</strong> will no longer be listed in Resources. The document itself isn’t deleted.
      </RemoveDialog>
    );
  }

  return (
    <Dialog title={resource ? "Edit resource" : "Add a resource"} variant="modal" onClose={onClose}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextField id="url" label="Link" required inputMode="url" autoComplete="off" placeholder="https://docs.google.com/…" value={values.url} error={errors.url}
              // The link usually says what it is. If not, the type stays as it was.
              onChange={(e) => change({ url: e.target.value, kind: detectKind(e.target.value.trim()) ?? values.kind })} />
            <p className="mt-1.5 text-[12px] text-muted">For Google files, set sharing so everyone with a YM email can open it. For a finance handbook or report, paste its GitHub link, and later changes show here on their own.</p>
          </div>
          <div className="sm:col-span-2">
            <TextField id="title" label="Title" required autoComplete="off" value={values.title} error={errors.title} onChange={(e) => change({ title: e.target.value })} />
          </div>
          <SelectField id="category" label="Category" value={values.category} error={errors.category} onChange={(category) => change({ category })}>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </SelectField>
          <SelectField id="kind" label="Type" value={values.kind} error={errors.kind} onChange={(kind) => change({ kind: kind as Kind | "" })}>
            {Object.entries(KINDS).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
          </SelectField>
          <TextField id="updatedOn" label="Last updated" type="date" value={values.updatedOn} error={errors.updatedOn}
            disabled={isFinancePage(values.url) || githubPage(values.url.trim()) !== null} // These know their own dates.
            onChange={(e) => change({ updatedOn: e.target.value })} />
          <label className="flex min-h-11 items-center gap-3 text-[14px] text-ink sm:mt-7">
            <input type="checkbox" checked={values.isPinned} onChange={(e) => change({ isPinned: e.target.checked })} className="size-5 shrink-0 accent-forest-950" />
            Pin to the top
          </label>
        </div>
        {message && <p role="alert" className="mt-4 text-[13px] font-medium text-danger">{message}</p>}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
          {resource && (
            <button type="button" disabled={pending} onClick={() => setRemoving(true)} className="mr-auto min-h-11 px-1 text-[13px] font-semibold text-danger hover:underline">
              Remove
            </button>
          )}
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <button type="submit" disabled={pending} className={primaryButton}>{pending ? "Saving…" : resource ? "Save changes" : "Add resource"}</button>
        </div>
      </form>
    </Dialog>
  );
}

type SelectFieldProps = { id: string; label: string; value: string; error?: string; onChange: (value: string) => void; children: ReactNode };

function SelectField({ id, label, value, error, onChange, children }: SelectFieldProps) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} required>{label}</Label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}
        aria-required aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}>
        <option value="" disabled>Choose one</option>
        {children}
      </select>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
