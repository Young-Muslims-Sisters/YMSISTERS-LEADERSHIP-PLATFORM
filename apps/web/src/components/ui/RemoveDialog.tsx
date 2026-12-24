import type { ReactNode } from "react";
import { secondaryButton } from "./buttons";
import { Dialog } from "./Dialog";

type Props = { title: string; children: ReactNode; pending: boolean; message?: string; onRemove: () => void; onCancel: () => void; onClose: () => void };

// Asks once more before removing something.
export function RemoveDialog({ title, children, pending, message, onRemove, onCancel, onClose }: Props) {
  return (
    <Dialog title={title} variant="modal" onClose={onClose}>
      <p className="text-[14px] leading-relaxed text-ink">{children}</p>
      {message && <p role="alert" className="mt-3 text-[13px] font-medium text-danger">{message}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" autoFocus disabled={pending} onClick={onCancel} className={secondaryButton}>Cancel</button>
        <button type="button" disabled={pending} onClick={onRemove}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-danger px-6 text-[15px] font-semibold text-white disabled:opacity-50">
          {pending ? "Removing…" : "Remove"}
        </button>
      </div>
    </Dialog>
  );
}
