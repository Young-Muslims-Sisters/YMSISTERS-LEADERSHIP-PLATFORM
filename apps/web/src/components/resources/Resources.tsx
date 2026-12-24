"use client";

import { Fragment, useMemo, useState } from "react";
import { inputClass } from "@/components/form/fields";
import { PageTitle } from "@/components/ui/AppShell";
import { primaryButton, secondaryButton } from "@/components/ui/buttons";
import { SearchBox } from "@/components/ui/display";
import { Pagination, usePaged } from "@/components/ui/Pagination";
import { categoryHref, KINDS, searchResources, type Category, type Resource } from "@/lib/resources/resource";
import { KindIcon, ResourceLink, shortDate } from "./bits";
import { ResourceDialog } from "./ResourceDialog";

type Props = {
  resources: Resource[];
  categories: Category[];
  canEdit: boolean;
  initialCategory: string | null; // slug
};

export function Resources({ resources, categories, canEdit, initialCategory }: Props) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [editing, setEditing] = useState<Resource | "new" | null>(null);

  // Kept in the address, so a category can be shared and Back returns to it.
  const chooseCategory = (slug: string | null) => {
    setCategory(slug);
    window.history.replaceState(null, "", categoryHref(slug));
  };

  const found = useMemo(() => searchResources(resources, search), [resources, search]);
  const results = category ? found.filter((r) => r.category.slug === category) : found;
  const { visible, pagination } = usePaged(results, JSON.stringify([search, category]));
  const pinned = resources.filter((r) => r.isPinned);
  const browsing = !search.trim() && !category;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle subtitle="Handbooks, guides, reports and forms for YM Sisters leadership.">Resources</PageTitle>
        </div>
        {canEdit && <button type="button" onClick={() => setEditing("new")} className={primaryButton}>Add a resource</button>}
      </div>

      <div className="mt-6 flex">
        <SearchBox aria-label="Search resources" placeholder="Search handbooks, guides, templates, waivers…"
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {browsing && pinned.length > 0 && <Pinned resources={pinned} />}

      <div className="mt-8 grid gap-4 lg:grid-cols-[236px_minmax(0,1fr)] lg:gap-6">
        <CategoryPicker categories={categories} found={found} value={category} onChange={chooseCategory} />
        <div>
          <p role="status" className="sr-only">{results.length} {results.length === 1 ? "resource" : "resources"}</p>
          {results.length > 0
            ? <ResourceTable resources={visible} onEdit={canEdit ? setEditing : undefined} />
            : <NoResults search={search.trim()} onClear={() => { setSearch(""); chooseCategory(null); }} />}
          {results.length > 0 && <Pagination {...pagination} />}
        </div>
      </div>

      {editing && (
        <ResourceDialog resource={editing === "new" ? null : editing} categories={categories}
          initialCategory={category ?? ""} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function Pinned({ resources }: { resources: Resource[] }) {
  return (
    <section aria-labelledby="pinned-heading" className="mt-7">
      <h2 id="pinned-heading" className="mb-3 text-[16px] font-bold text-forest-950">Pinned</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(215px,1fr))]">
        {resources.map((r) => (
          <li key={r.id} className="relative flex flex-col rounded-2xl border border-sage-300 bg-white p-4 hover:border-forest-600 hover:bg-mint-25">
            <KindIcon kind={r.kind} />
            <ResourceLink resource={r} className="mt-3 flex items-start justify-between gap-2 text-[14px] leading-snug font-semibold text-forest-950 after:absolute after:inset-0 after:rounded-2xl [&_svg]:text-forest-600">
              <span className="min-w-0 break-words">{r.title}</span>
            </ResourceLink>
            <p className="mt-1 text-[12px] text-muted">{r.category.name}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

type CategoryPickerProps = { categories: Category[]; found: Resource[]; value: string | null; onChange: (slug: string | null) => void };

// A list beside the table on large screens, a dropdown on small ones. Counts follow the search.
function CategoryPicker({ categories, found, value, onChange }: CategoryPickerProps) {
  const options = [
    { slug: null, name: "All resources", count: found.length },
    ...categories.map((c) => ({ ...c, count: found.filter((r) => r.category.slug === c.slug).length })),
  ];
  return (
    <>
      <select aria-label="Category" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={`${inputClass} lg:hidden`}>
        {options.map((o) => <option key={o.slug} value={o.slug ?? ""}>{o.name} ({o.count})</option>)}
      </select>
      <div role="group" aria-label="Categories" className="self-start border-line pr-3 max-lg:hidden lg:border-r">
        {options.map((o) => (
          <Fragment key={o.slug}>
            <button type="button" aria-pressed={o.slug === value} onClick={() => onChange(o.slug)}
              className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${o.slug === null ? "text-[14px] font-bold text-forest-950" : `text-[13px] ${o.slug === value ? "font-semibold text-forest-950" : "text-ink"}`} ${
                o.slug === value ? "bg-mint-100" : "hover:bg-mint-25"
              }`}>
              {o.name}
              <span className="text-[12px] font-normal text-muted">{o.count}</span>
            </button>
            {o.slug === null && <hr className="my-2 border-line" />}
          </Fragment>
        ))}
      </div>
    </>
  );
}

type ResourceTableProps = { resources: Resource[]; onEdit?: (resource: Resource) => void };

function ResourceTable({ resources, onEdit }: ResourceTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-sage-300 bg-white">
      <table className="w-full text-left text-[13px] max-md:block">
        <thead className="bg-mint-50 max-md:sr-only">
          <tr className="[&>th]:border-b [&>th]:border-sage-300 [&>th]:px-4 [&>th]:py-4 [&>th]:font-bold [&>th]:text-forest-950">
            <th scope="col">Name</th>
            <th scope="col">Category</th>
            <th scope="col">Updated</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {resources.map((r) => (
            <tr key={r.id} className="border-line not-last:border-b hover:bg-mint-25 max-md:flex max-md:items-center max-md:gap-3 max-md:p-4 md:[&>td]:px-4 md:[&>td]:py-3">
              <td className="max-md:min-w-0 max-md:flex-1">
                <div className="flex items-center gap-3">
                  <KindIcon kind={r.kind} />
                  <div className="min-w-0">
                    <p className="text-[14px] leading-snug font-semibold break-words text-forest-950">{r.title}</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {KINDS[r.kind]}
                      <span className="md:hidden">, {r.category.name}</span>
                    </p>
                  </div>
                </div>
              </td>
              <td className="max-md:hidden">{r.category.name}</td>
              <td className="whitespace-nowrap text-muted max-md:hidden">{r.updatedOn ? shortDate(r.updatedOn) : "—"}</td>
              <td>
                <div className="flex items-center justify-end gap-1 max-md:flex-col-reverse">
                  {onEdit && (
                    <button type="button" onClick={() => onEdit(r)} aria-label={`Edit ${r.title}`}
                      className="min-h-10 rounded-lg px-3 font-semibold text-forest-600 hover:bg-mint-100">Edit</button>
                  )}
                  <ResourceLink resource={r} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-sand px-3.5 font-semibold text-forest-950 hover:bg-cream-line">
                    <span>Open<span className="sr-only"> {r.title}</span></span>
                  </ResourceLink>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NoResults({ search, onClear }: { search: string; onClear: () => void }) {
  return (
    <div className="rounded-xl border border-sage-300 bg-white p-10 text-center">
      <p className="text-[14px] text-ink">{search ? `No resources match “${search}”.` : "There’s nothing here yet."}</p>
      <button type="button" onClick={onClear} className={`${secondaryButton} mt-4`}>Show all resources</button>
    </div>
  );
}
