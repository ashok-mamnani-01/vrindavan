import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, type AdminBlock, type AdminBooking, type AdminCalendarNight, type AdminSettings, type EmailLogEntry } from "../lib/api";
import { formatIsoLocal } from "../lib/dates";

type Tab = "pending" | "upcoming" | "past" | "calendar" | "blocks" | "emails" | "settings";
type AdminStats = { pending: number; upcoming: number; nightsThisMonth: number; occupancyNext90Days: number };

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("pending");
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [blocks, setBlocks] = useState<AdminBlock[]>([]);
  const [logs, setLogs] = useState<EmailLogEntry[]>([]);
  const [stats, setStats] = useState<AdminStats>({ pending: 0, upcoming: 0, nightsThisMonth: 0, occupancyNext90Days: 0 });
  const [calendarNights, setCalendarNights] = useState<AdminCalendarNight[]>([]);
  const [calendarMonth, setCalendarMonth] = useState(() => formatIsoLocal(new Date()).slice(0, 7));
  const [search, setSearch] = useState("");
  const [bookingPage, setBookingPage] = useState(1);
  const [hasNextBookingPage, setHasNextBookingPage] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<AdminBooking | null>(null);
  const [approvalTarget, setApprovalTarget] = useState<AdminBooking | null>(null);
  const approvalDialogRef = useRef<HTMLDialogElement>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("Family use");

  const [adminSettings, setAdminSettings] = useState<AdminSettings | null>(null);
  const [ownerEmailInput, setOwnerEmailInput] = useState("");
  const [emailModeInput, setEmailModeInput] = useState<"live" | "test">("live");
  const [settingsSaved, setSettingsSaved] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  async function refreshAll() {
    const [b, bl, em, st, cfg] = await Promise.all([
      api.adminBookings(undefined, bookingPage),
      api.adminBlocks(),
      api.adminEmailLogs(),
      api.adminStats(),
      api.adminSettings(),
    ]);
    setBookings(b);
    setHasNextBookingPage(b.length === 25);
    setBlocks(bl);
    setLogs(em);
    setStats(st);
    setAdminSettings(cfg);
    setOwnerEmailInput(cfg.ownerEmail);
    setEmailModeInput(cfg.emailMode === "test" ? "test" : "live");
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

  useEffect(() => {
    if (!authed) return;
    const timer = window.setInterval(() => void refreshAll(), 60_000);
    const refreshOnFocus = () => void refreshAll();
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [authed, bookingPage]);

  useEffect(() => {
    if (authed && tab === "calendar") {
      api.adminCalendar(calendarMonth).then(setCalendarNights).catch((err) => setActionError(err instanceof Error ? err.message : "Could not load calendar."));
    }
  }, [authed, tab, calendarMonth]);

  useEffect(() => {
    const dialog = approvalDialogRef.current;
    if (approvalTarget && dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, [approvalTarget]);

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

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setActionError(null);
    setSettingsSaved(null);
    setSavingSettings(true);
    try {
      const updated = await api.adminUpdateSettings(ownerEmailInput.trim(), emailModeInput);
      setAdminSettings(updated);
      setOwnerEmailInput(updated.ownerEmail);
      setEmailModeInput(updated.emailMode === "test" ? "test" : "live");
      setSettingsSaved(
        updated.emailMode === "live"
          ? "Settings saved. Emails are sent directly to guests and the owner address."
          : `Settings saved in test mode. All outgoing emails redirect to ${updated.testRecipient}.`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSavingSettings(false);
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
          className="royal-card mx-auto max-w-sm bg-ivory/95 p-7"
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

  const displayedBookings = (tab === "pending" ? pending : tab === "upcoming" ? upcoming : past).filter((b) =>
    `${b.name} ${b.email} ${b.phone} ${b.ref}`.toLowerCase().includes(search.toLowerCase().trim()),
  );
  const [calendarYear, calendarMonthNumber] = calendarMonth.split("-").map(Number);
  const calendarFirstDay = new Date(calendarYear, calendarMonthNumber - 1, 1);
  const calendarDayCount = new Date(calendarYear, calendarMonthNumber, 0).getDate();
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: calendarFirstDay.getDay() }, () => null),
    ...Array.from({ length: calendarDayCount }, (_, index) => index + 1),
  ];
  const nightsByDate = new Map(calendarNights.map((night) => [night.night, night]));
  const calendarTitle = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(calendarFirstDay);

  function shiftCalendarMonth(amount: number) {
    const nextMonth = new Date(calendarYear, calendarMonthNumber - 1 + amount, 1);
    setCalendarMonth(`${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`);
  }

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

        <section aria-label="Overview" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            [stats.pending, "Pending requests"],
            [stats.upcoming, "Upcoming stays"],
            [stats.nightsThisMonth, "Nights this month"],
            [`${stats.occupancyNext90Days}%`, "Occupancy next 90 days"],
          ].map(([value, label]) => (
            <div key={label} className="rounded-card border border-saffron/30 bg-white p-4">
              <div className="font-display text-2xl font-semibold text-aubergine">{value}</div>
              <div className="mt-1 text-xs text-ink/70">{label}</div>
            </div>
          ))}
        </section>

        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              ["pending", `Pending (${pending.length})`],
              ["upcoming", `Upcoming (${upcoming.length})`],
              ["past", `Past & Decided (${past.length})`],
              ["calendar", "Calendar"],
              ["blocks", `Blocked Dates (${blocks.length})`],
              ["emails", `Email Log (${logs.length})`],
              ["settings", "Settings"],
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
          <label className="mt-5 block max-w-md text-xs font-semibold text-aubergine">
            Search bookings
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, phone or reference" className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/20 bg-white px-3 text-sm font-normal" />
          </label>
        )}

        {tab === "calendar" && (
          <section className="mt-6 rounded-card border border-saffron/30 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-aubergine">Stay calendar</h2>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Previous month" onClick={() => shiftCalendarMonth(-1)} className="min-h-[42px] min-w-[42px] rounded-full border border-aubergine/20 text-lg text-aubergine hover:bg-blush/40">‹</button>
                <input aria-label="Calendar month" type="month" value={calendarMonth} onChange={(e) => setCalendarMonth(e.target.value)} className="min-h-[42px] rounded-xl border border-aubergine/20 px-3" />
                <button type="button" aria-label="Next month" onClick={() => shiftCalendarMonth(1)} className="min-h-[42px] min-w-[42px] rounded-full border border-aubergine/20 text-lg text-aubergine hover:bg-blush/40">›</button>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-aubergine">{calendarTitle}</h3>
              <div aria-label="Calendar legend" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink/75">
                <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-aubergine" />Confirmed</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-saffron" />Pending</span>
                <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-rose" />Blocked</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1.5 sm:gap-2" role="grid" aria-label={calendarTitle}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} role="columnheader" className="py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-ink/55 sm:text-xs">{day}</div>
              ))}
              {calendarCells.map((day, index) => {
                if (day === null) return <div key={`empty-${index}`} role="gridcell" aria-hidden="true" className="min-h-[68px] sm:min-h-[104px]" />;
                const dayKey = `${calendarMonth}-${String(day).padStart(2, "0")}`;
                const night = nightsByDate.get(dayKey);
                const isToday = dayKey === todayIso;
                const markerClass = night?.kind === "blocked"
                  ? "border-rose/35 bg-rose/10 text-rose"
                  : night?.kind === "pending"
                    ? "border-saffron/45 bg-saffron/10 text-aubergine"
                    : night
                      ? "border-aubergine/25 bg-blush/60 text-aubergine"
                      : "border-aubergine/10 bg-ivory/55 text-ink";
                const description = !night ? "No booking" : night.kind === "blocked"
                  ? `Blocked${night.reason ? `: ${night.reason}` : ""}`
                  : `${night.kind === "pending" ? "Pending request" : "Confirmed stay"}: ${night.name ?? "Guest"}${night.ref ? ` (${night.ref})` : ""}`;
                return (
                  <div key={dayKey} role="gridcell" aria-label={`${dayKey}. ${description}`} title={description} className={`min-h-[68px] overflow-hidden rounded-xl border p-1.5 sm:min-h-[104px] sm:p-2 ${markerClass}`}>
                    <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-bougainvillea text-white" : ""}`}>{day}</div>
                    {night && <div className="mt-1.5">
                      <span aria-hidden="true" className={`mx-auto block h-2 w-2 rounded-full sm:hidden ${night.kind === "blocked" ? "bg-rose" : night.kind === "pending" ? "bg-saffron" : "bg-aubergine"}`} />
                      <span className="hidden break-words text-[10px] font-semibold leading-tight sm:block">{night.kind === "blocked" ? "Blocked" : night.kind === "pending" ? `Pending · ${night.name ?? "Guest"}` : night.name ?? "Confirmed"}</span>
                      {night.reason && <span className="hidden truncate text-[9px] leading-tight text-rose sm:block">{night.reason}</span>}
                    </div>}
                  </div>
                );
              })}
            </div>
            {calendarNights.length === 0 ? <p className="mt-5 text-sm text-ink/70">No stays or blocks this month.</p> : (
              <ul className="hidden mt-4 divide-y divide-saffron/20">
                {calendarNights.map((night) => <li key={night.night} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                  <time className="font-semibold text-aubergine">{night.night}</time>
                  <span className={night.kind === "blocked" ? "text-rose" : night.kind === "pending" ? "text-saffron" : "text-ink"}>
                    {night.kind === "blocked" ? `Blocked${night.reason ? ` · ${night.reason}` : ""}` : `${night.kind === "pending" ? "Pending: " : ""}${night.name ?? "Booking"} (${night.ref ?? ""})`}
                  </span>
                </li>)}
              </ul>
            )}
          </section>
        )}

        {(tab === "pending" || tab === "upcoming" || tab === "past") && (
          <>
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
                            onClick={() => setApprovalTarget(b)}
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
                          onClick={() => {
                            const reason = window.prompt(`Reason for cancelling ${b.name}'s booking?`);
                            if (reason?.trim()) handleDecision(b.id, "cancel", reason.trim());
                          }}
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
          <div className="mt-3 flex items-center justify-end gap-3 text-sm">
            <button type="button" disabled={bookingPage === 1} onClick={() => setBookingPage((page) => page - 1)} className="min-h-[40px] rounded-full border border-aubergine/25 px-4 text-aubergine disabled:opacity-40">Previous</button>
            <span className="text-ink/70">Page {bookingPage}</span>
            <button type="button" disabled={!hasNextBookingPage} onClick={() => setBookingPage((page) => page + 1)} className="min-h-[40px] rounded-full border border-aubergine/25 px-4 text-aubergine disabled:opacity-40">Next</button>
          </div>
          </>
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

        {tab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="royal-card mt-6 max-w-xl space-y-4 bg-ivory/95 p-6"
          >
            <div>
              <h2 className="font-display text-xl font-semibold text-aubergine">Owner Notification Settings</h2>
              <p className="mt-1 text-xs text-ink/70">
                Choose the owner email address that receives new booking requests, reminders, and reply-to messages.
              </p>
            </div>

            <div>
              <label htmlFor="owner-email-input" className="block text-xs font-semibold text-aubergine">
                Owner email address
              </label>
              <input
                id="owner-email-input"
                type="email"
                required
                value={ownerEmailInput}
                onChange={(e) => {
                  setOwnerEmailInput(e.target.value);
                  setSettingsSaved(null);
                }}
                placeholder="owner@example.com"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/20 bg-white px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="email-mode-select" className="block text-xs font-semibold text-aubergine">
                Email delivery mode
              </label>
              <select
                id="email-mode-select"
                value={emailModeInput}
                onChange={(e) => {
                  setEmailModeInput(e.target.value === "test" ? "test" : "live");
                  setSettingsSaved(null);
                }}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/20 bg-white px-3.5 py-2 text-sm"
              >
                <option value="live">Live — Send directly to guest &amp; owner email</option>
                <option value="test">Test — Redirect all emails to {adminSettings?.testRecipient ?? "test recipient"}</option>
              </select>
            </div>

            {emailModeInput === "test" && adminSettings && (
              <div className="rounded-xl border border-saffron/30 bg-blush/35 px-4 py-3 text-xs text-ink/80">
                In <strong>test</strong> mode, guests will not receive emails directly — every email is redirected to{" "}
                <span className="font-mono">{adminSettings.testRecipient}</span> with a{" "}
                <code>[TEST → recipient]</code> subject prefix.
              </div>
            )}

            {settingsSaved && (
              <div className="rounded-xl border border-saffron/45 bg-blush/50 px-4 py-2.5 text-xs font-medium text-aubergine">
                {settingsSaved}
              </div>
            )}

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] rounded-full bg-aubergine px-6 py-2 text-sm font-semibold text-ivory hover:bg-aubergine/90 disabled:opacity-60"
            >
              {savingSettings ? "Saving…" : "Save settings"}
            </button>
          </form>
        )}
      </div>

      {approvalTarget && (
        <dialog
          ref={approvalDialogRef}
          aria-labelledby="approve-dialog-title"
          aria-describedby="approve-dialog-description"
          onCancel={(event) => {
            event.preventDefault();
            setApprovalTarget(null);
          }}
          className="w-[calc(100%-2rem)] max-w-md rounded-3xl border border-saffron/30 bg-ivory p-0 text-ink shadow-2xl backdrop:bg-ink/60"
        >
          <div className="p-6 sm:p-7">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-bougainvillea">Booking approval</div>
            <h2 id="approve-dialog-title" className="mt-2 font-display text-2xl font-semibold text-aubergine">
              Confirm this booking?
            </h2>
            <p id="approve-dialog-description" className="mt-2 text-sm leading-6 text-ink/75">
              Approve <strong className="text-aubergine">{approvalTarget.name}</strong> for {approvalTarget.checkIn} to {approvalTarget.checkOut} ({approvalTarget.nights} {approvalTarget.nights === 1 ? "night" : "nights"}, {approvalTarget.guests} guests)? A confirmation email will be sent.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setApprovalTarget(null)}
                className="min-h-[46px] rounded-full border border-aubergine/25 px-5 text-sm font-semibold text-aubergine hover:bg-blush/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bougainvillea"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => {
                  const booking = approvalTarget;
                  setApprovalTarget(null);
                  void handleDecision(booking.id, "approve");
                }}
                className="min-h-[46px] rounded-full bg-aubergine px-5 text-sm font-semibold text-ivory hover:bg-aubergine/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bougainvillea"
              >
                Approve booking
              </button>
            </div>
          </div>
        </dialog>
      )}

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
              required
              minLength={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="mt-3 w-full rounded-xl border border-aubergine/25 p-3 text-sm"
              placeholder="e.g. Dates reserved for family maintenance"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {["Dates not available", "Maintenance", "Family use", "Too many guests"].map((reason) => (
                <button key={reason} type="button" onClick={() => setRejectReason(reason)} className="rounded-full border border-aubergine/20 px-3 py-1.5 text-xs text-aubergine">{reason}</button>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink/70">Guest will see: could not be confirmed due to: {rejectReason || "…"}</p>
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
                disabled={rejectReason.trim().length < 3}
                onClick={() => handleDecision(rejectTarget.id, "reject", rejectReason)}
                className="rounded-full bg-rose px-4 py-2 text-xs font-semibold text-ivory disabled:opacity-50"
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
