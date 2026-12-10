import { Suspense } from "react";
import { connection } from "next/server";
import { AccessGate } from "@/components/form/AccessGate";
import { AnnualForm } from "@/components/form/AnnualForm";
import { env } from "@/lib/server/env";
import { formLocked, hasFormAccess } from "@/lib/server/form-access";
import { loadReferenceData } from "@/lib/server/reference";

export default function Page() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <Suspense fallback={<p className="px-6 py-16 text-center text-[14px] text-muted">Loading the form…</p>}>
        <FormLoader />
      </Suspense>
    </div>
  );
}

async function FormLoader() {
  await connection();
  if (!(await hasFormAccess())) return <AccessGate cycleYear={env.cycleYear} locked={formLocked()} />;
  const reference = await loadReferenceData();
  return <AnnualForm reference={reference} cycleYear={env.cycleYear} />;
}
