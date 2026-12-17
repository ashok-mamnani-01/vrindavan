import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { AdminBooking } from "../../lib/api";

const REJECT_PRESETS = ["Dates not available", "Maintenance", "Family use", "Too many guests"];
const CANCEL_PRESETS = ["Family schedule change", "Property maintenance", "Weather / road access", "Guest requested"];

function ModalShell({
  onClose,
  titleId,
  children,
}: {
  onClose: () => void;
  titleId: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#140A22]/65 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#E7DEC9] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-ink/50 hover:bg-[#F5EFE6] hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function ApproveBookingDialog({
  booking,
  onClose,
  onConfirm,
}: {
  booking: AdminBooking;
  onClose: () => void;
  onConfirm: (id: number) => void;
}) {
  return (
    <ModalShell onClose={onClose} titleId="approve-dialog-title">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
            Booking Approval · {booking.ref}
          </span>
          <h2 id="approve-dialog-title" className="mt-1 font-display text-xl font-semibold text-aubergine">
            Confirm this booking?
          </h2>
        </div>
      </div>
      <p className="mt-4 rounded-xl bg-[#FAF6F1] px-4 py-3 text-sm leading-6 text-ink/80">
        Approve <strong className="text-aubergine">{booking.name}</strong> for{" "}
        <span className="font-medium text-aubergine">
          {booking.checkIn} → {booking.checkOut}
        </span>{" "}
        ({booking.nights} {booking.nights === 1 ? "night" : "nights"}, {booking.guests} guests). A confirmation email
        and calendar invite will be sent immediately.
      </p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] rounded-xl border border-[#DFD5C5] px-4 text-sm font-medium text-ink/80 hover:bg-[#FAF6F1]"
        >
          Go back
        </button>
        <button
          type="button"
          onClick={() => onConfirm(booking.id)}
          className="min-h-[42px] rounded-xl bg-aubergine px-5 text-sm font-semibold text-ivory shadow-sm hover:bg-aubergine/90"
        >
          Approve booking
        </button>
      </div>
    </ModalShell>
  );
}

export function ReasonDecisionDialog({
  mode,
  booking,
  reason,
  onReasonChange,
  onClose,
  onConfirm,
}: {
  mode: "reject" | "cancel";
  booking: AdminBooking;
  reason: string;
  onReasonChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const isCancel = mode === "cancel";
  const presets = isCancel ? CANCEL_PRESETS : REJECT_PRESETS;
  const titleId = isCancel ? "cancel-dialog-title" : "reject-dialog-title";

  return (
    <ModalShell onClose={onClose} titleId={titleId}>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose/10 text-rose">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose">
            {isCancel ? "Cancel Confirmed Stay" : "Decline Request"}
          </span>
          <h2 id={titleId} className="mt-1 font-display text-xl font-semibold text-aubergine">
            {isCancel ? `Cancel booking ${booking.ref}` : `Reject ${booking.ref}`}
          </h2>
        </div>
      </div>

      <p className="mt-3 text-xs leading-5 text-ink/70">
        {isCancel
          ? `Provide a clear reason to notify ${booking.name} (${booking.checkIn} → ${booking.checkOut}):`
          : `Provide a reason to send to ${booking.name}:`}
      </p>

      <textarea
        rows={3}
        required
        minLength={3}
        value={reason}
        onChange={(e) => onReasonChange(e.target.value)}
        className="mt-2.5 w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/60 p-3 text-sm text-ink focus:border-aubergine focus:bg-white focus:outline-none"
        placeholder={isCancel ? "e.g. Urgent family maintenance on those dates" : "e.g. Dates reserved for family use"}
      />

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onReasonChange(preset)}
            className="rounded-lg border border-[#E2D9CB] bg-[#FAF6F1] px-2.5 py-1 text-xs font-medium text-aubergine hover:border-aubergine/35 hover:bg-blush/40"
          >
            {preset}
          </button>
        ))}
      </div>

      <p className="mt-2.5 text-xs text-ink/65">
        Guest email message: <em>{reason.trim() || "…"}</em>
      </p>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] rounded-xl border border-[#DFD5C5] px-4 text-sm font-medium text-ink/80 hover:bg-[#FAF6F1]"
        >
          {isCancel ? "Keep booking" : "Go back"}
        </button>
        <button
          type="button"
          disabled={reason.trim().length < 3}
          onClick={onConfirm}
          className="min-h-[42px] rounded-xl bg-rose px-5 text-sm font-semibold text-white shadow-sm hover:bg-rose/90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isCancel ? "Confirm cancellation" : "Send rejection"}
        </button>
      </div>
    </ModalShell>
  );
}
