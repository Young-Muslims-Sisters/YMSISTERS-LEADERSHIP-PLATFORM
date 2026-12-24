import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/login/actions";

type Path = "/directory" | "/resources" | "/admin";

const PAGES = [
  { href: "/", label: "Form" },
  { href: "/directory", label: "Leadership Directory" },
  { href: "/resources", label: "Resources" },
  { href: "/admin", label: "IT Dashboard" },
] as const;

// Top bar for signed-in pages. Only IT admins see the dashboard tab.
export function AppShell({ access, seesResources, active, children }: { access: string; seesResources: boolean; active: Path; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-app">
      <header className="border-b-2 border-cream-line bg-cream">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 px-4 max-sm:pt-2 sm:h-16 sm:px-7">
          <p className="mr-auto font-display text-[17px] leading-normal text-forest-950">YOUNG MUSLIMS</p>
          <nav aria-label="Main" className="flex h-full gap-5 max-sm:order-last max-sm:-mb-0.5 max-sm:w-full max-sm:gap-4 max-sm:overflow-x-auto">
            {PAGES.filter((p) => (p.href !== "/admin" || access === "it_admin") && (p.href !== "/resources" || seesResources)).map((p) => (
              <Link
                key={p.href}
                href={p.href}
                aria-current={p.href === active ? "page" : undefined}
                className={`flex min-h-11 sm:-mb-0.5 items-center border-b-2 text-[13px] font-semibold whitespace-nowrap ${
                  p.href === active ? "border-forest-950 text-forest-950" : "border-transparent text-forest-600 hover:text-forest-950"
                }`}
              >
                {p.label}
              </Link>
            ))}
          </nav>
          <form action={signOut}>
            <button className="h-9 rounded-lg border border-sage-300 bg-white px-3 text-[13px] font-semibold text-forest-950 hover:bg-mint-25">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] p-4 sm:p-7 lg:py-10">{children}</main>
    </div>
  );
}

export function PageTitle({ children, subtitle, aside }: { children: ReactNode; subtitle?: string; aside?: ReactNode }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="font-display text-[22px] leading-normal text-forest-950 uppercase sm:text-[30px]">{children}</h1>
        {aside}
      </div>
      {subtitle && <p className="mt-1 text-[14px] text-muted">{subtitle}</p>}
    </>
  );
}

// Placeholder shaped like the page while it loads, so the layout does not jump.
export function PageLoading({ stats = false }: { stats?: boolean }) {
  const bar = "bg-sage-200/50 motion-safe:animate-pulse";
  return (
    <div className="min-h-dvh bg-app" aria-busy="true">
      <header className="border-b-2 border-cream-line bg-cream">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center px-4 sm:px-7">
          <p className="font-display text-[17px] leading-normal text-forest-950">YOUNG MUSLIMS</p>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] p-4 sm:p-7 lg:py-10">
        <p className="sr-only" role="status">Loading…</p>
        <div className={`${bar} h-8 w-64 max-w-full rounded-md sm:h-10 sm:w-96`} />
        <div className={`${bar} mt-3 h-4 w-80 max-w-full rounded-md`} />
        {stats && (
          <div className="mt-6 grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className={`${bar} h-[76px] rounded-xl sm:h-[92px]`} />)}
          </div>
        )}
        <div className="mt-8 flex flex-col gap-3 md:flex-row">
          <div className={`${bar} h-12 rounded-xl md:flex-1`} />
          <div className={`${bar} h-12 w-full rounded-xl md:w-56`} />
        </div>
        <div className="mt-4 grid gap-3 md:gap-0 md:overflow-hidden md:rounded-xl md:border md:border-sage-300 md:bg-white">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-4 rounded-2xl border border-sage-200 bg-white p-4 md:rounded-none md:border-0 md:border-t md:border-line md:first:border-t-0">
              <div className={`${bar} size-10 shrink-0 rounded-full`} />
              <div className="flex-1">
                <div className={`${bar} h-4 w-40 rounded-md`} />
                <div className={`${bar} mt-2 h-3 w-56 max-w-full rounded-md`} />
              </div>
              <div className={`${bar} hidden h-6 w-20 rounded-full sm:block`} />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
