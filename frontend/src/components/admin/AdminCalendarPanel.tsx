import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AdminCalendarNight } from "../../lib/api";

export function AdminCalendarPanel({
  calendarMonth,
  todayIso,
  calendarNights,
  onChangeMonth,
}: {
  calendarMonth: string;
  todayIso: string;
  calendarNights: AdminCalendarNight[];
  onChangeMonth: (nextMonth: string) => void;
}) {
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
    onChangeMonth(`${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`);
  }

  return (
    <section className="rounded-2xl border border-[#E7DEC9] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE8DC] pb-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-aubergine">{calendarTitle}</h2>
          <p className="mt-0.5 text-xs text-ink/60">Night-by-night estate occupancy and owner holds</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div aria-label="Calendar legend" className="flex flex-wrap items-center gap-3 text-xs text-ink/75">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
              <i className="h-2 w-2 rounded-full bg-emerald-600" />
              Confirmed
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
              <i className="h-2 w-2 rounded-full bg-saffron" />
              Pending
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose/10 px-2.5 py-1 font-medium text-rose">
              <i className="h-2 w-2 rounded-full bg-rose" />
              Blocked
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shiftCalendarMonth(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD5C5] bg-white text-aubergine hover:bg-[#FAF6F1]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              aria-label="Calendar month"
              type="month"
              value={calendarMonth}
              onChange={(e) => onChangeMonth(e.target.value)}
              className="h-9 rounded-xl border border-[#DFD5C5] bg-white px-2.5 text-xs font-medium text-aubergine"
            />
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shiftCalendarMonth(1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD5C5] bg-white text-aubergine hover:bg-[#FAF6F1]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2" role="grid" aria-label={calendarTitle}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div key={day} role="columnheader" className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-ink/50">
            {day}
          </div>
        ))}
        {calendarCells.map((day, index) => {
          if (day === null) return <div key={`empty-${index}`} role="gridcell" aria-hidden="true" className="min-h-[68px] sm:min-h-[104px]" />;
          const dayKey = `${calendarMonth}-${String(day).padStart(2, "0")}`;
          const night = nightsByDate.get(dayKey);
          const isToday = dayKey === todayIso;
          const markerClass =
            night?.kind === "blocked"
              ? "border-rose/30 bg-rose/[0.06] text-rose"
              : night?.kind === "pending"
                ? "border-amber-300/70 bg-amber-50/75 text-amber-900"
                : night
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                  : "border-[#EDE6DA] bg-[#FCFBF9] text-ink hover:border-[#D9CEBC]";
          const description = !night
            ? "No booking"
            : night.kind === "blocked"
              ? `Blocked${night.reason ? `: ${night.reason}` : ""}`
              : `${night.kind === "pending" ? "Pending request" : "Confirmed stay"}: ${night.name ?? "Guest"}${night.ref ? ` (${night.ref})` : ""}`;

          return (
            <div
              key={dayKey}
              role="gridcell"
              aria-label={`${dayKey}. ${description}`}
              title={description}
              className={`min-h-[68px] overflow-hidden rounded-xl border p-1.5 transition sm:min-h-[104px] sm:p-2 ${markerClass}`}
            >
              <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-bougainvillea text-white shadow-sm" : ""}`}>
                {day}
              </div>
              {night && (
                <div className="mt-1.5">
                  <span
                    aria-hidden="true"
                    className={`mx-auto block h-2 w-2 rounded-full sm:hidden ${night.kind === "blocked" ? "bg-rose" : night.kind === "pending" ? "bg-saffron" : "bg-emerald-600"}`}
                  />
                  <span className="hidden break-words text-[10px] font-semibold leading-tight sm:block">
                    {night.kind === "blocked" ? "Blocked" : night.kind === "pending" ? `Pending · ${night.name ?? "Guest"}` : (night.name ?? "Confirmed")}
                  </span>
                  {night.reason && <span className="hidden truncate text-[9px] leading-tight text-rose sm:block">{night.reason}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {calendarNights.length === 0 && <p className="mt-4 text-center text-xs text-ink/60">No stays or owner blocks scheduled this month.</p>}
    </section>
  );
}
