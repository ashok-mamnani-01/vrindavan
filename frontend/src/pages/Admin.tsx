import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  Ban,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Inbox,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  api,
  type AdminBlock,
  type AdminBooking,
  type AdminCalendarNight,
  type AdminSettings,
  type EmailLogEntry,
} from "../lib/api";
import { formatIsoLocal } from "../lib/dates";
import { AdminCalendarPanel } from "../components/admin/AdminCalendarPanel";
import { ApproveBookingDialog, ReasonDecisionDialog } from "../components/admin/AdminDialogs";

type Tab = "pending" | "upcoming" | "past" | "calendar" | "blocks" | "emails" | "settings";
type AdminStats = { pending: number; upcoming: number; nightsThisMonth: number; occupancyNext90Days: number };
type NavItem = {
  key: Tab;
  label: string;
  icon: typeof Clock;
  count?: number;
  highlight?: boolean;
};
type NavGroup = { heading: string; items: NavItem[] };

const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  pending: {
    title: "Pending Requests",
    subtitle: "Review new guest stay requests and respond within 48 hours before automatic expiry.",
  },
  upcoming: {
    title: "Upcoming Stays",
    subtitle: "Confirmed upcoming arrivals at 74, Vrindavan.",
  },
  past: {
    title: "Past & Decided",
    subtitle: "Completed stays along with declined, cancelled, and expired requests.",
  },
  calendar: {
    title: "Stay Calendar",
    subtitle: "Month-at-a-glance occupancy, pending holds, and owner-blocked nights.",
  },
  blocks: {
    title: "Blocked Dates",
    subtitle: "Reserve nights for family use, private gatherings, or property upkeep.",
  },
  emails: {
    title: "Email Delivery Log",
    subtitle: "Audit trail for every guest acknowledgement, confirmation invite, and owner alert.",
  },
  settings: {
    title: "Owner Settings",
    subtitle: "Manage where booking notifications go and switch between Live and Test delivery.",
  },
};

const STATUS_STYLE: Record<string, { badge: string; dot: string }> = {
  pending: {
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-saffron",
  },
  approved: {
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-600",
  },
  rejected: {
    badge: "border-rose/25 bg-rose/10 text-rose",
    dot: "bg-rose",
  },
  cancelled: {
    badge: "border-slate-200 bg-slate-100 text-slate-700",
    dot: "bg-slate-500",
  },
  expired: {
    badge: "border-slate-200 bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "G";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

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
  const [refreshing, setRefreshing] = useState(false);

  const [approvalTarget, setApprovalTarget] = useState<AdminBooking | null>(null);
  const [reasonModal, setReasonModal] = useState<{ mode: "reject" | "cancel"; booking: AdminBooking } | null>(null);
  const [decisionReason, setDecisionReason] = useState("");

  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("Family use");

  const [adminSettings, setAdminSettings] = useState<AdminSettings | null>(null);
  const [ownerEmailInput, setOwnerEmailInput] = useState("");
  const [emailModeInput, setEmailModeInput] = useState<"live" | "test">("live");
  const [settingsSaved, setSettingsSaved] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const settingsInitialized = useRef(false);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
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
      if (!settingsInitialized.current) {
        setOwnerEmailInput(cfg.ownerEmail);
        setEmailModeInput(cfg.emailMode === "test" ? "test" : "live");
        settingsInitialized.current = true;
      }
    } finally {
      setRefreshing(false);
    }
  }, [bookingPage]);

  useEffect(() => {
    api
      .adminMe()
      .then(() => {
        setAuthed(true);
        return refreshAll();
      })
      .catch(() => setAuthed(false));
  }, [refreshAll]);

  useEffect(() => {
    if (!authed) return;
    const timer = window.setInterval(() => void refreshAll(), 60_000);
    const refreshOnFocus = () => void refreshAll();
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [authed, refreshAll]);

  useEffect(() => {
    if (authed && tab === "calendar") {
      api
        .adminCalendar(calendarMonth)
        .then(setCalendarNights)
        .catch((err) => setActionError(err instanceof Error ? err.message : "Could not load calendar."));
    }
  }, [authed, tab, calendarMonth]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    try {
      await api.adminLogin(password);
      setAuthed(true);
      setPassword("");
      await refreshAll();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSigningIn(false);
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
      setReasonModal(null);
      setDecisionReason("");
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
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F3EE] p-8 text-sm text-aubergine/75">
        <div className="flex items-center gap-3 rounded-2xl border border-[#E7DEC9] bg-white px-5 py-3.5 shadow-sm">
          <RefreshCw className="h-4 w-4 animate-spin text-aubergine" />
          <span>Loading estate console…</span>
        </div>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F3EE] px-4 py-12 text-ink">
        <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E7DEC9] bg-white shadow-xl">
          <div className="bg-[#1D0F30] px-7 py-6 text-ivory">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-saffron/45 bg-saffron/15 font-display text-lg font-semibold text-saffron">
                  74
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-saffron/90">
                    74, Vrindavan
                  </div>
                  <div className="text-xs text-ivory/70">Estate Management Console</div>
                </div>
              </div>
              <ShieldCheck className="h-5 w-5 text-saffron/85" />
            </div>
          </div>

          <form onSubmit={handleLogin} className="p-7">
            <h1 className="font-display text-2xl font-semibold text-aubergine">Owner Dashboard</h1>
            <p className="mt-1 text-xs text-ink/65">Sign in with your administrator password to manage bookings.</p>

            <label htmlFor="admin-password" className="mt-5 block text-xs font-semibold uppercase tracking-wider text-aubergine">
              Admin password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter admin password"
                className="min-h-[44px] w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/50 pl-10 pr-3.5 text-sm text-ink focus:border-aubergine focus:bg-white focus:outline-none"
              />
            </div>

            {authError && (
              <p className="mt-2.5 rounded-lg border border-rose/25 bg-rose/10 px-3 py-2 text-xs font-medium text-rose">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="mt-5 min-h-[46px] w-full rounded-xl bg-aubergine px-5 py-2.5 text-sm font-semibold text-ivory shadow-sm transition hover:bg-aubergine/90 disabled:opacity-60"
            >
              {signingIn ? "Signing in…" : "Sign in"}
            </button>

            <div className="mt-5 border-t border-[#EFE8DC] pt-4 text-center">
              <Link to="/" className="text-xs font-medium text-bougainvillea hover:underline">
                ← Return to 74, Vrindavan website
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const displayedBookings = (tab === "pending" ? pending : tab === "upcoming" ? upcoming : past).filter((b) =>
    `${b.name} ${b.email} ${b.phone} ${b.ref}`.toLowerCase().includes(search.toLowerCase().trim()),
  );

  const navGroups: NavGroup[] = [
    {
      heading: "Reservations",
      items: [
        { key: "pending" as const, label: "Pending Requests", count: pending.length, icon: Clock, highlight: pending.length > 0 },
        { key: "upcoming" as const, label: "Upcoming Stays", count: upcoming.length, icon: CalendarCheck2 },
        { key: "past" as const, label: "Past & Decided", count: past.length, icon: Archive },
      ],
    },
    {
      heading: "Operations",
      items: [
        { key: "calendar" as const, label: "Stay Calendar", icon: CalendarDays },
        { key: "blocks" as const, label: "Blocked Dates", count: blocks.length, icon: Ban },
      ],
    },
    {
      heading: "System",
      items: [
        { key: "emails" as const, label: "Email Logs", count: logs.length, icon: MailCheck },
        { key: "settings" as const, label: "Settings", icon: Settings },
      ],
    },
  ];

  const isLiveEmail = adminSettings?.emailMode !== "test";

  return (
    <div className="flex min-h-screen bg-[#F7F3EE] text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-saffron/20 lg:bg-[#1D0F30] lg:text-ivory">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-saffron/45 bg-saffron/15 font-display text-lg font-semibold text-saffron">
            74
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-base font-semibold tracking-wide text-ivory">74, Vrindavan</div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-saffron/80">Owner Console</div>
          </div>
        </div>

        <nav aria-label="Admin sections" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {navGroups.map((group) => (
            <div key={group.heading}>
              <div className="px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory/45">
                {group.heading}
              </div>
              <div className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTab(item.key)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium transition ${
                        active
                          ? "bg-white/15 text-white shadow-inner ring-1 ring-saffron/35"
                          : "text-ivory/75 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 ${active ? "text-saffron" : "text-ivory/60"}`} />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.count === "number" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                            item.highlight
                              ? "bg-saffron text-[#1D0F30]"
                              : active
                                ? "bg-white/20 text-white"
                                : "bg-white/10 text-ivory/75"
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-3 border-t border-white/10 p-4">
          {adminSettings && (
            <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold text-ivory">
                <span className={`h-2 w-2 rounded-full ${isLiveEmail ? "bg-emerald-400" : "bg-amber-400"}`} />
                {isLiveEmail ? "Live Email Delivery" : "Test Email Redirect"}
              </div>
              <div className="mt-1 truncate text-ivory/60" title={adminSettings.ownerEmail}>
                Owner: {adminSettings.ownerEmail}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ivory/75 hover:bg-white/10 hover:text-ivory"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Live Site
            </Link>
            <button
              type="button"
              onClick={async () => {
                await api.adminLogout();
                setAuthed(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ivory/80 hover:bg-rose/25 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 border-b border-[#E7DEC9] bg-white/90 px-4 py-3.5 backdrop-blur-md sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 lg:hidden">
                <Link to="/" className="text-[11px] font-semibold uppercase tracking-[0.2em] text-bougainvillea">
                  74, Vrindavan
                </Link>
              </div>
              <h1 className="font-display text-2xl font-semibold text-aubergine sm:text-[26px]">
                {TAB_META[tab].title}
              </h1>
              <p className="mt-0.5 text-xs text-ink/60">{TAB_META[tab].subtitle}</p>
            </div>

            <div className="flex items-center gap-2">
              {adminSettings && (
                <button
                  type="button"
                  onClick={() => setTab("settings")}
                  className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium sm:inline-flex ${
                    isLiveEmail
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${isLiveEmail ? "bg-emerald-600" : "bg-saffron"}`} />
                  {isLiveEmail ? "Live emails" : "Test redirect"}
                </button>
              )}
              <button
                type="button"
                onClick={() => void refreshAll()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DFD5C5] bg-white px-3.5 text-xs font-semibold text-aubergine hover:bg-[#FAF6F1]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.adminLogout();
                  setAuthed(false);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DFD5C5] bg-white px-3.5 text-xs font-semibold text-aubergine hover:bg-[#FAF6F1] lg:hidden"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Nav */}
          <div className="mx-auto mt-3 flex max-w-6xl gap-1.5 overflow-x-auto pb-1 lg:hidden">
            {navGroups.flatMap((g) => g.items).map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-aubergine text-ivory shadow-sm"
                      : "border border-[#E2D9CB] bg-[#FAF6F1] text-aubergine"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                  {typeof item.count === "number" && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-white text-aubergine"}`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-8">
          {/* KPI Summary Strip */}
          <section aria-label="Overview" className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
            <div className="rounded-2xl border border-[#E7DEC9] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink/65">Pending Requests</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Clock className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-aubergine">{stats.pending}</div>
              <div className="mt-1 text-[11px] text-ink/55">
                {stats.pending > 0 ? "Awaiting your decision" : "All requests reviewed"}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E7DEC9] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink/65">Upcoming Stays</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CalendarCheck2 className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-aubergine">{stats.upcoming}</div>
              <div className="mt-1 text-[11px] text-ink/55">Confirmed upcoming arrivals</div>
            </div>

            <div className="rounded-2xl border border-[#E7DEC9] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink/65">Nights This Month</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-lavender/40 text-aubergine">
                  <Moon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-aubergine">{stats.nightsThisMonth}</div>
              <div className="mt-1 text-[11px] text-ink/55">Booked estate nights</div>
            </div>

            <div className="rounded-2xl border border-[#E7DEC9] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink/65">90-Day Occupancy</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blush/80 text-bougainvillea">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-aubergine">
                {stats.occupancyNext90Days}%
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                <div
                  className="h-full rounded-full bg-bougainvillea transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, stats.occupancyNext90Days))}%` }}
                />
              </div>
            </div>
          </section>

          {actionError && (
            <div className="rounded-2xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm font-medium text-rose">
              {actionError}
            </div>
          )}

          {/* Bookings Table View */}
          {(tab === "pending" || tab === "upcoming" || tab === "past") && (
            <section className="overflow-hidden rounded-2xl border border-[#E7DEC9] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8DC] px-4 py-3.5 sm:px-5">
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                  <input
                    aria-label="Search bookings"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search guest name, email, phone or VR ref…"
                    className="h-10 w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/60 pl-10 pr-9 text-sm text-ink placeholder:text-ink/45 focus:border-aubergine focus:bg-white focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink/45 hover:bg-[#EFE8DC] hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-xs font-medium text-ink/60">
                  Showing <span className="font-semibold text-aubergine">{displayedBookings.length}</span>{" "}
                  {displayedBookings.length === 1 ? "booking" : "bookings"}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EFE8DC] bg-[#FAF6F1] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5C4E6B]">
                    <tr>
                      <th className="px-5 py-3">Reference</th>
                      <th className="px-5 py-3">Guest</th>
                      <th className="px-5 py-3">Stay Window</th>
                      <th className="px-5 py-3">Notes</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {displayedBookings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-14 text-center">
                          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FAF6F1] text-aubergine/45">
                            <Inbox className="h-5 w-5" />
                          </div>
                          <p className="mt-3 text-sm font-medium text-aubergine">No bookings in this view</p>
                          <p className="mt-1 text-xs text-ink/55">
                            {search ? "Try clearing or changing your search query." : "New guest activity will appear here automatically."}
                          </p>
                        </td>
                      </tr>
                    )}
                    {displayedBookings.map((b) => {
                      const statusUi = STATUS_STYLE[b.status] ?? STATUS_STYLE.expired;
                      return (
                        <tr key={b.id} className="transition hover:bg-[#FAF6F1]/75">
                          <td className="px-5 py-4 align-top whitespace-nowrap">
                            <span className="inline-block whitespace-nowrap rounded-lg border border-[#E7DEC9] bg-[#FAF6F1] px-2.5 py-1 font-mono text-xs font-semibold text-aubergine">
                              {b.ref}
                            </span>
                          </td>
                          <td className="px-5 py-4 align-top">
                            <div className="flex items-start gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aubergine/10 font-display text-xs font-semibold text-aubergine">
                                {getInitials(b.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-aubergine">{b.name}</div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink/65">
                                  <span className="inline-flex items-center gap-1 font-medium text-aubergine/80">
                                    <Users className="h-3 w-3" />
                                    {b.guests}
                                  </span>
                                  <span>·</span>
                                  <span>{b.phone}</span>
                                  <span>·</span>
                                  <a href={`mailto:${b.email}`} className="text-aubergine/85 hover:underline">
                                    {b.email}
                                  </a>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 align-top whitespace-nowrap">
                            <div className="font-medium text-ink">
                              {b.checkIn} → {b.checkOut}
                            </div>
                            <div className="mt-0.5 inline-block rounded-md bg-lavender/25 px-2 py-0.5 text-[11px] font-medium text-aubergine">
                              {b.nights} {b.nights === 1 ? "night" : "nights"}
                            </div>
                          </td>
                          <td className="max-w-xs px-5 py-4 align-top text-xs leading-5 text-ink/75">
                            {b.comments || <span className="text-ink/40">No notes</span>}
                          </td>
                          <td className="px-5 py-4 align-top">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${statusUi.badge}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${statusUi.dot}`} />
                              {b.status}
                            </span>
                            {b.rejectReason && (
                              <div className="mt-1.5 max-w-[200px] text-xs text-rose">{b.rejectReason}</div>
                            )}
                          </td>
                          <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                            {b.status === "pending" && (
                              <div className="inline-flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setApprovalTarget(b)}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-aubergine px-3 py-1.5 text-xs font-semibold text-ivory shadow-sm hover:bg-aubergine/90"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReasonModal({ mode: "reject", booking: b });
                                    setDecisionReason("");
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose/35 bg-white px-3 py-1.5 text-xs font-semibold text-rose hover:bg-rose/10"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </div>
                            )}
                            {b.status === "approved" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReasonModal({ mode: "cancel", booking: b });
                                  setDecisionReason("");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-rose/35 bg-white px-3 py-1.5 text-xs font-semibold text-rose hover:bg-rose/10"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel booking
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-[#EFE8DC] bg-[#FAF6F1]/50 px-5 py-3 text-xs">
                <span className="text-ink/65">
                  Page <strong className="text-aubergine">{bookingPage}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={bookingPage === 1}
                    onClick={() => setBookingPage((page) => page - 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DFD5C5] bg-white px-3 font-medium text-aubergine hover:bg-[#FAF6F1] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!hasNextBookingPage}
                    onClick={() => setBookingPage((page) => page + 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DFD5C5] bg-white px-3 font-medium text-aubergine hover:bg-[#FAF6F1] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {tab === "calendar" && (
            <AdminCalendarPanel
              calendarMonth={calendarMonth}
              todayIso={todayIso}
              calendarNights={calendarNights}
              onChangeMonth={setCalendarMonth}
            />
          )}

          {tab === "blocks" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleAddBlock} className="space-y-4 rounded-2xl border border-[#E7DEC9] bg-white p-6 shadow-sm">
                <div>
                  <h2 className="font-display text-xl font-semibold text-aubergine">Block Dates</h2>
                  <p className="mt-1 text-xs text-ink/60">Prevent guests from requesting dates reserved for family or maintenance.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-aubergine">First night</label>
                    <input
                      type="date"
                      required
                      value={blockStart}
                      onChange={(e) => setBlockStart(e.target.value)}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/50 px-3 text-sm focus:border-aubergine focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-aubergine">Check-out (exclusive)</label>
                    <input
                      type="date"
                      required
                      value={blockEnd}
                      onChange={(e) => setBlockEnd(e.target.value)}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/50 px-3 text-sm focus:border-aubergine focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-aubergine">Reason</label>
                  <input
                    type="text"
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/50 px-3 text-sm focus:border-aubergine focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-aubergine px-5 py-2 text-sm font-semibold text-ivory shadow-sm hover:bg-aubergine/90"
                >
                  <Ban className="h-4 w-4" />
                  Block dates
                </button>
              </form>

              <div className="rounded-2xl border border-[#E7DEC9] bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-aubergine">Blocked Nights</h2>
                  <span className="rounded-full bg-[#FAF6F1] px-2.5 py-1 text-xs font-semibold text-aubergine">
                    {blocks.length} active
                  </span>
                </div>
                <ul className="mt-4 divide-y divide-[#F0EAE0] text-sm">
                  {blocks.length === 0 && (
                    <li className="py-8 text-center text-xs text-ink/60">No owner-blocked nights currently scheduled.</li>
                  )}
                  {blocks.map((bl) => (
                    <li key={bl.night} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-lg bg-rose/10 px-2.5 py-1 font-mono text-xs font-semibold text-rose">
                          {bl.night}
                        </span>
                        {bl.reason && <span className="text-xs text-ink/70">{bl.reason}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUnblock(bl.night)}
                        className="rounded-lg border border-rose/35 px-3 py-1 text-xs font-semibold text-rose hover:bg-rose/10"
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
            <section className="overflow-hidden rounded-2xl border border-[#E7DEC9] bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-[#EFE8DC] px-5 py-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-aubergine">
                  <Mail className="h-4 w-4 text-bougainvillea" />
                  Recent Dispatches
                </div>
                <span className="text-xs text-ink/60">{logs.length} logged</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EFE8DC] bg-[#FAF6F1] uppercase tracking-[0.06em] text-[#5C4E6B]">
                    <tr>
                      <th className="px-5 py-3">Time</th>
                      <th className="px-5 py-3">Event</th>
                      <th className="px-5 py-3">Recipient</th>
                      <th className="px-5 py-3">Subject</th>
                      <th className="px-5 py-3">Delivery</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {logs.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-ink/60">
                          No email logs yet.
                        </td>
                      </tr>
                    )}
                    {logs.map((l) => (
                      <tr key={l.id} className="hover:bg-[#FAF6F1]/70">
                        <td className="px-5 py-3 font-mono text-[11px] whitespace-nowrap text-ink/70">{l.createdAt}</td>
                        <td className="px-5 py-3">
                          <span className="rounded-md bg-[#FAF6F1] px-2 py-0.5 font-mono text-[11px] font-semibold text-aubergine">
                            {l.kind}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-medium text-ink">{l.toEmail}</td>
                        <td className="px-5 py-3 text-ink/80">{l.subject}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              l.status === "sent"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-rose/30 bg-rose/10 text-rose"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${l.status === "sent" ? "bg-emerald-600" : "bg-rose"}`} />
                            {l.status === "sent" ? "Sent" : "Failed"}
                          </span>
                          {l.error && <div className="mt-1 max-w-xs text-[11px] text-rose">{l.error}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === "settings" && (
            <form onSubmit={handleSaveSettings} className="max-w-2xl space-y-6 rounded-2xl border border-[#E7DEC9] bg-white p-6 shadow-sm">
              <div className="border-b border-[#EFE8DC] pb-4">
                <h2 className="font-display text-xl font-semibold text-aubergine">Owner Notification Settings</h2>
                <p className="mt-1 text-xs text-ink/65">
                  Configure the recipient for approval requests and choose whether guest notifications deliver live.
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
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/50 px-3.5 py-2 text-sm text-ink focus:border-aubergine focus:bg-white focus:outline-none"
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
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DFD5C5] bg-[#FAF6F1]/50 px-3.5 py-2 text-sm text-ink focus:border-aubergine focus:bg-white focus:outline-none"
                >
                  <option value="live">Live — Send directly to guest &amp; owner email</option>
                  <option value="test">Test — Redirect all emails to {adminSettings?.testRecipient ?? "test recipient"}</option>
                </select>
              </div>

              {emailModeInput === "test" && adminSettings && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  In <strong>test</strong> mode, guests do not receive emails directly — every email redirects to{" "}
                  <span className="font-mono font-semibold">{adminSettings.testRecipient}</span> with a{" "}
                  <code>[TEST → recipient]</code> subject prefix.
                </div>
              )}

              {settingsSaved && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                  {settingsSaved}
                </div>
              )}

              <div className="flex items-center justify-end border-t border-[#EFE8DC] pt-4">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="min-h-[44px] rounded-xl bg-aubergine px-6 py-2 text-sm font-semibold text-ivory shadow-sm hover:bg-aubergine/90 disabled:opacity-60"
                >
                  {savingSettings ? "Saving…" : "Save settings"}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      {approvalTarget && (
        <ApproveBookingDialog
          booking={approvalTarget}
          onClose={() => setApprovalTarget(null)}
          onConfirm={(id) => {
            setApprovalTarget(null);
            void handleDecision(id, "approve");
          }}
        />
      )}

      {reasonModal && (
        <ReasonDecisionDialog
          mode={reasonModal.mode}
          booking={reasonModal.booking}
          reason={decisionReason}
          onReasonChange={setDecisionReason}
          onClose={() => {
            setReasonModal(null);
            setDecisionReason("");
          }}
          onConfirm={() => void handleDecision(reasonModal.booking.id, reasonModal.mode, decisionReason.trim())}
        />
      )}
    </div>
  );
}
