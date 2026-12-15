import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, type AdminBlock, type AdminBooking, type EmailLogEntry } from "../lib/api";
import { formatIsoLocal } from "../lib/dates";

type Tab = "pending" | "upcoming" | "past" | "blocks" | "emails";

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("pending");
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [blocks, setBlocks] = useState<AdminBlock[]>([]);
  const [logs, setLogs] = useState<EmailLogEntry[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<AdminBooking | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("Family use");

  async function refreshAll() {
    const [b, bl, em] = await Promise.all([
      api.adminBookings(),
      api.adminBlocks(),
      api.adminEmailLogs(),
    ]);
    setBookings(b);
    setBlocks(bl);
    setLogs(em);
  }

  useEffect(() => {
    api
      .adminMe()
      .then(() => {
        setAuthed(true);
        return refreshAll();
      })
      .catch(() => setAuthed(false));
  }, []);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    try {
      await api.adminLogin(password);
      setAuthed(true);
      setPassword("");
      await refreshAll();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed.");
    }
  }

  const [todayIso] = useState(() => formatIsoLocal(new Date()));
  const pending = bookings.filter((b) => b.status === "pending");
  const upcoming = bookings.filter((b) => b.status === "approved" && b.checkOut >= todayIso);
  const past = bookings.filter(
    (b) =>
      b.status === "rejected" ||
      b.status === "cancelled" ||
      b.status === "expired" ||
      (b.status === "approved" && b.checkOut < todayIso),
  );

  async function handleDecision(id: number, action: "approve" | "reject" | "cancel", reason?: string) {
    setActionError(null);
    try {
      await api.adminDecide(id, action, reason);
      setRejectTarget(null);
      setRejectReason("");
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function handleAddBlock(e: FormEvent) {
    e.preventDefault();
    setActionError(null);
    try {
      await api.adminCreateBlock(blockStart, blockEnd, blockReason);
      setBlockStart("");
      setBlockEnd("");
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not block dates.");
    }
  }

  async function handleUnblock(night: string) {
    setActionError(null);
    const dt = new Date(night + "T00:00:00");
    dt.setDate(dt.getDate() + 1);
    const nextIso = formatIsoLocal(dt);
    try {
      await api.adminDeleteBlock(night, nextIso);
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not unblock date.");
    }
  }

  if (authed === null) {
    return <div className="min-h-screen bg-ivory p-8 text-sm text-ink/70">Checking admin session…</div>;
  }

  if (!authed) {
    return (
      <div className="min-h-screen bg-ivory px-4 py-16 text-ink">
        <form
          onSubmit={handleLogin}
          className="mx-auto max-w-sm rounded-card border border-saffron/35 bg-ivory p-7 shadow-sm"
        >
          <Link to="/" className="text-xs font-semibold uppercase tracking-[0.2em] text-bougainvillea">
            74, Vrindavan
          </Link>
          <h1 className="mt-2 font-display text-2xl font-semibold text-aubergine">Owner Dashboard</h1>
          <label htmlFor="admin-password" className="mt-5 block text-sm font-medium text-aubergine">
            Admin password
          </label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/25 px-3.5 py-2 text-sm"
          />
          {authError && <p className="mt-2 text-xs text-rose">{authError}</p>}
          <button
            type="submit"
            className="mt-5 min-h-[46px] w-full rounded-full bg-aubergine px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-aubergine/90"
          >
            Sign in
          </button>
        </form>
      </div>
    );
  }

  const displayedBookings = tab === "pending" ? pending : tab === "upcoming" ? upcoming : past;

  return (
    <div className="min-h-screen bg-ivory px-4 py-8 text-ink sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-saffron/30 pb-5">
          <div>
            <Link to="/" className="text-xs font-semibold uppercase tracking-[0.2em] text-bougainvillea">
              ← Back to 74, Vrindavan
            </Link>
            <h1 className="mt-1 font-display text-3xl font-semibold text-aubergine">Owner Dashboard</h1>
          </div>
          <button
            type="button"
            onClick={async () => {
              await api.adminLogout();
              setAuthed(false);
            }}
            className="min-h-[40px] rounded-full border border-aubergine/30 px-4 py-1.5 text-xs font-semibold text-aubergine"
          >
            Sign out
          </button>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              ["pending", `Pending (${pending.length})`],
              ["upcoming", `Upcoming (${upcoming.length})`],
              ["past", `Past & Decided (${past.length})`],
              ["blocks", `Blocked Dates (${blocks.length})`],
              ["emails", `Email Log (${logs.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === key
                  ? "bg-aubergine text-ivory"
                  : "border border-aubergine/20 bg-ivory text-aubergine hover:bg-blush/50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {actionError && (
          <div className="mt-4 rounded-xl border border-rose/35 bg-rose/10 px-4 py-2.5 text-sm text-rose">
            {actionError}
          </div>
        )}

        {(tab === "pending" || tab === "upcoming" || tab === "past") && (
          <div className="mt-6 overflow-x-auto rounded-card border border-saffron/30 bg-ivory">
            <table className="w-full text-left text-sm">
              <thead className="bg-blush/50 text-xs uppercase text-aubergine">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Guest</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Comments</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-saffron/20">
                {displayedBookings.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink/65">
                      No bookings in this view.
                    </td>
                  </tr>
                )}
                {displayedBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{b.ref}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-aubergine">{b.name}</div>
                      <div className="text-xs text-ink/70">
                        {b.guests} guests · {b.phone} · {b.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {b.checkIn} → {b.checkOut} ({b.nights}n)
                    </td>
                    <td className="px-4 py-3 max-w-xs text-xs text-ink/80">{b.comments}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-blush px-2.5 py-0.5 text-xs font-semibold capitalize text-aubergine">
                        {b.status}
                      </span>
                      {b.rejectReason && <div className="mt-1 text-xs text-rose">{b.rejectReason}</div>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {b.status === "pending" && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDecision(b.id, "approve")}
                            className="rounded-full bg-aubergine px-3 py-1.5 text-xs font-semibold text-ivory"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(b);
                              setRejectReason("");
                            }}
                            className="rounded-full bg-rose px-3 py-1.5 text-xs font-semibold text-ivory"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {b.status === "approved" && (
                        <button
                          type="button"
                          onClick={() => handleDecision(b.id, "cancel")}
                          className="rounded-full border border-rose px-3 py-1.5 text-xs font-semibold text-rose"
                        >
                          Cancel booking
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "blocks" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleAddBlock}
              className="rounded-card border border-saffron/30 bg-ivory p-5 space-y-4"
            >
              <h2 className="font-display text-xl font-semibold text-aubergine">Block Dates</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-aubergine">First night</label>
                  <input
                    type="date"
                    required
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-aubergine/20 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-aubergine">Check-out (exclusive)</label>
                  <input
                    type="date"
                    required
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-aubergine/20 px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-aubergine">Reason</label>
                <input
                  type="text"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-aubergine/20 px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] rounded-full bg-aubergine px-5 py-2 text-sm font-semibold text-ivory"
              >
                Block dates
              </button>
            </form>

            <div className="rounded-card border border-saffron/30 bg-ivory p-5">
              <h2 className="font-display text-xl font-semibold text-aubergine">Blocked Nights</h2>
              <ul className="mt-4 divide-y divide-saffron/20 text-sm">
                {blocks.length === 0 && <li className="py-4 text-ink/65">No blocked dates.</li>}
                {blocks.map((bl) => (
                  <li key={bl.night} className="flex items-center justify-between py-2.5">
                    <div>
                      <span className="font-semibold text-aubergine">{bl.night}</span>
                      {bl.reason && <span className="ml-2 text-xs text-ink/70">({bl.reason})</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblock(bl.night)}
                      className="rounded-full border border-rose px-3 py-1 text-xs font-semibold text-rose"
                    >
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {tab === "emails" && (
          <div className="mt-6 overflow-x-auto rounded-card border border-saffron/30 bg-ivory">
            <table className="w-full text-left text-xs">
              <thead className="bg-blush/50 uppercase text-aubergine">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Kind</th>
                  <th className="px-4 py-3">To</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-saffron/20">
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-ink/65">
                      No email logs yet.
                    </td>
                  </tr>
                )}
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{l.createdAt}</td>
                    <td className="px-4 py-3 font-mono">{l.kind}</td>
                    <td className="px-4 py-3">{l.toEmail}</td>
                    <td className="px-4 py-3">{l.subject}</td>
                    <td className="px-4 py-3">
                      <span className={l.status === "sent" ? "font-semibold text-aubergine" : "font-semibold text-rose"}>
                        {l.status}
                      </span>
                      {l.error && <div className="text-rose">{l.error}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4"
        >
          <div className="w-full max-w-md rounded-card bg-ivory p-6 shadow-xl">
            <h2 className="font-display text-xl font-semibold text-aubergine">
              Reject {rejectTarget.ref}
            </h2>
            <p className="mt-1 text-xs text-ink/70">
              Provide a reason to send to {rejectTarget.name}:
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="mt-3 w-full rounded-xl border border-aubergine/25 p-3 text-sm"
              placeholder="e.g. Dates reserved for family maintenance"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-full border border-aubergine/30 px-4 py-2 text-xs font-semibold text-aubergine"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDecision(rejectTarget.id, "reject", rejectReason)}
                className="rounded-full bg-rose px-4 py-2 text-xs font-semibold text-ivory"
              >
                Send rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
