"use client";

import { useState, useTransition } from "react";
import { setYmEmail } from "@/app/admin/actions";
import { TextField } from "@/components/form/fields";
import { primaryButton } from "@/components/ui/buttons";
import { YM_EMAIL_DOMAIN } from "@/lib/form/schema";

// Once IT has created the YM email, saving it here puts it on the person's profile.
export function SetYmEmail({ userId }: { userId: string }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await setYmEmail(userId, email).catch(() => ({ ok: false as const, error: "That didn’t work. Please try again." }));
      if (!result.ok) setError(result.error);
    });

  return (
    <section aria-label="Add YM email" className="mt-4 rounded-xl border border-[#c9b6e8] bg-[#f4effb] p-4">
      <h3 className="text-[12px] font-bold tracking-wide text-forest-950 uppercase">Needs a YM email</h3>
      <p className="mt-1 mb-3 text-[13px] leading-relaxed text-ink">
        After you create their account, enter it here. It’s added to their profile and the directory right away.
      </p>
      <form className="flex flex-col gap-3 sm:flex-row sm:items-start" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="flex-1">
          <TextField id="newYmEmail" label="New YM email" required type="email" autoComplete="off"
            placeholder={`name@${YM_EMAIL_DOMAIN}`} value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
        </div>
        <button type="submit" disabled={pending || !email.trim()} className={`${primaryButton} sm:mt-7`}>
          {pending ? "Saving…" : "Save"}
        </button>
      </form>
    </section>
  );
}
