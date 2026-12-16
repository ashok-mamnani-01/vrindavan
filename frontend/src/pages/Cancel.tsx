import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { api, type CancelInfo } from "../lib/api";

export default function Cancel() {
  const { token = "" } = useParams();
  const [info, setInfo] = useState<CancelInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getCancel(token)
      .then((d) => {
        if (active) setInfo(d);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Invalid cancellation link.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleCancel() {
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.postCancel(token);
      setInfo(updated);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to cancel booking.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-ivory via-ivory to-blush/35 px-4 py-12 text-ink">
      <div className="royal-card mx-auto max-w-lg bg-ivory/95 p-6 sm:p-8">
        <Link to="/" className="text-xs font-semibold uppercase tracking-[0.2em] text-bougainvillea">
          74, Vrindavan
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold text-aubergine">Cancel Stay</h1>

        {loading && (
          <div className="mt-6 flex items-center gap-2 text-sm text-ink/75">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading booking…
          </div>
        )}

        {!loading && error && (
          <div className="mt-5 rounded-2xl border border-rose/30 bg-rose/10 p-4 text-sm text-rose">
            {error}
          </div>
        )}

        {!loading && info && (
          <div className="mt-5 space-y-5">
            <div className="rounded-2xl border border-saffron/30 bg-blush/40 p-4 text-sm">
              <div><strong>Reference:</strong> {info.ref}</div>
              <div className="mt-1"><strong>Guest:</strong> {info.name}</div>
              <div className="mt-1"><strong>Dates:</strong> {info.checkIn} → {info.checkOut} ({info.nights} nights)</div>
              <div className="mt-1"><strong>Status:</strong> {info.status}</div>
            </div>

            {done && (
              <div className="flex items-center gap-2 rounded-2xl border border-saffron/40 bg-blush/50 p-4 text-sm text-aubergine">
                <CheckCircle2 className="h-5 w-5 text-bougainvillea" />
                <span>Your booking has been cancelled and the dates are now released.</span>
              </div>
            )}

            {!done && (info.status === "pending" || info.status === "approved") && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancel}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-rose px-6 py-3 text-sm font-semibold text-ivory hover:bg-rose/90 disabled:opacity-60"
              >
                {submitting ? "Cancelling…" : "Confirm cancellation"}
              </button>
            )}

            {!done && info.status !== "pending" && info.status !== "approved" && (
              <p className="text-sm text-ink/75">This booking is already {info.status}.</p>
            )}

            <Link to="/" className="inline-block text-sm font-semibold text-aubergine underline">
              Return to 74, Vrindavan
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
