"use client";

import { useActionState } from "react";
import { unlockForm, type UnlockState } from "@/app/actions";
import { primaryButton } from "@/components/ui/buttons";
import { DirectoryLink } from "@/components/ui/DirectoryLink";
import { FieldError, inputClass, Label } from "./fields";
import { FormTitle, WelcomeShell } from "./Welcome";

const initialState: UnlockState = { error: null };

// Shown before the form until the visitor enters the shared access code.
export function AccessGate({ cycleYear, locked }: { cycleYear: number; locked: boolean }) {
  const [state, action, pending] = useActionState(unlockForm, initialState);
  return (
    <WelcomeShell labelledBy="access-heading">
      <FormTitle id="access-heading" cycleYear={cycleYear} />
      {locked ? (
        <p className="mt-5 max-w-[440px] text-[15px] leading-relaxed text-ink">
          The form isn&rsquo;t open right now. Please check back soon or contact YM IT.
        </p>
      ) : (
        <form action={action} className="mt-6 w-full max-w-[360px] text-left">
          <Label htmlFor="access-code">Access code</Label>
          <input
            id="access-code"
            name="code"
            type="text"
            required
            maxLength={200}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className={inputClass}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "access-code-error" : "access-code-hint"}
          />
          <FieldError id="access-code-error" message={state.error ?? undefined} />
          {!state.error && (
            <p id="access-code-hint" className="mt-1.5 text-[12px] text-muted">
              It&rsquo;s in the message that came with the form link.
            </p>
          )}
          <button type="submit" disabled={pending} className={`${primaryButton} mt-6 w-full`}>
            {pending ? "Checking…" : "Continue"}
          </button>
        </form>
      )}
      <div className="mt-5 max-sm:w-full max-sm:[&_a]:w-full max-sm:[&_a]:justify-center">
        <DirectoryLink />
      </div>
    </WelcomeShell>
  );
}
