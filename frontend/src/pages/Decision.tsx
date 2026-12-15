import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { api, type DecisionInfo } from "../lib/api";

export default function Decision() {
  const { token = "" } = useParams();
  const [searchParams] = useSearchParams();
  const initialAction = searchParams.get("a") === "reject" ? "reject" : "approve";

  const [info, setInfo] = useState<DecisionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"approve" | "reject">(initialAction);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getDecision(token)
      .then((data) => {
        if (active) {
          setInfo(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Invalid or expired decision link.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function submitDecision(action: "approve" | "reject") {
    setError(null);
    if (action === "reject" && reason.trim().length < 3) {
      setError("Please enter a short reason for the guest (at least 3 characters).");
      return;
    }
    setSubmitting(true);
    try {
      const updated = await api.postDecision(token, action, action === "reject" ? reason.trim() : undefined);
      setInfo(updated);
      setDoneMessage("Done. The guest has been emailed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record decision.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-ivory via-ivory to-blush/35 px-4 py-12 text-ink">
      <div className="royal-card mx-auto max-w-xl bg-ivory/95 p-6 sm:p-8">
        <Link to="/" className="text-xs font-semibold uppercase tracking-[0.2em] text-bougainvillea">
          74, Vrindavan
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold text-aubergine">Booking Decision</h1>

        {loading && (
          <div className="mt-6 flex items-center gap-2 text-sm text-ink/75">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading request details…
          </div>
        )}

        {!loading && error && !info && (
          <div className="mt-6 rounded-2xl border border-rose/30 bg-rose/10 p-5 text-sm text-rose">
            <p className="font-semibold">This decision link is no longer valid.</p>
            <p className="mt-1">{error}</p>
            <div className="mt-4 flex gap-3">
              <Link to="/admin" className="rounded-full bg-aubergine px-4 py-2 text-xs font-semibold text-ivory">
                Open Admin Dashboard
              </Link>
              <Link to="/" className="rounded-full border border-aubergine/30 px-4 py-2 text-xs font-semibold text-aubergine">
                Back to home
              </Link>
            </div>
          </div>
        )}

        {!loading && info && (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-saffron/30 bg-blush/40 p-5 text-sm leading-relaxed">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold text-aubergine">{info.ref}</span>
                <span className="rounded-full bg-aubergine px-3 py-0.5 text-xs font-semibold uppercase text-ivory">
                  {info.status}
                </span>
              </div>
              <dl className="mt-3 space-y-1.5">
                <div><strong>Guest:</strong> {info.name} ({info.guests} guests)</div>
                <div><strong>Dates:</strong> {info.checkIn} → {info.checkOut} ({info.nights} night{info.nights === 1 ? "" : "s"})</div>
                <div><strong>Email:</strong> {info.email}</div>
                <div><strong>Phone:</strong> {info.phone}</div>
                <div><strong>Comments:</strong> {info.comments}</div>
              </dl>
            </div>

            {doneMessage && (
              <div className="flex items-center gap-2 rounded-2xl border border-saffron/40 bg-blush/50 p-4 text-sm font-medium text-aubergine">
                <CheckCircle2 className="h-5 w-5 text-bougainvillea" />
                <span>{doneMessage}</span>
              </div>
            )}

            {!doneMessage && info.status !== "pending" && (
              <div className="rounded-2xl border border-saffron/40 bg-saffron/15 p-4 text-sm text-ink">
                <strong>Already decided:</strong> this booking is currently <strong>{info.status}</strong>.
                {info.rejectReason && <div className="mt-1">Reason: {info.rejectReason}</div>}
                <div className="mt-3">
                  <Link to="/admin" className="font-semibold text-aubergine underline">
                    Manage in Admin Dashboard
                  </Link>
                </div>
              </div>
            )}

            {info.status === "pending" && (
              <div className="space-y-4">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setMode("approve")}
                    className={`min-h-[44px] flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
                      mode === "approve"
                        ? "bg-aubergine text-ivory"
                        : "border border-aubergine/25 text-aubergine"
                    }`}
                  >
                    Approve stay
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("reject")}
                    className={`min-h-[44px] flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
                      mode === "reject"
                        ? "bg-rose text-ivory"
                        : "border border-rose/30 text-rose"
                    }`}
                  >
                    Reject stay
                  </button>
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose/30 bg-rose/10 px-3.5 py-2.5 text-sm text-rose">
                    <XCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {mode === "approve" ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitDecision("approve")}
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-aubergine px-6 py-3 text-sm font-semibold text-ivory hover:bg-aubergine/90 disabled:opacity-60"
                  >
                    {submitting ? "Confirming…" : "Confirm Approval"}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <label htmlFor="reject-reason" className="block text-sm font-medium text-aubergine">
                      Reason for rejection (shared with the guest)
                    </label>
                    <textarea
                      id="reject-reason"
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Family is staying that weekend / Maintenance scheduled"
                      className="w-full rounded-xl border border-aubergine/25 bg-ivory px-3.5 py-2.5 text-sm focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/20"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitDecision("reject")}
                      className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-rose px-6 py-3 text-sm font-semibold text-ivory hover:bg-rose/90 disabled:opacity-60"
                    >
                      {submitting ? "Sending…" : "Send rejection"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
