import { useEffect, useMemo, useState } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import "react-day-picker/style.css";
import { AlertCircle, CalendarDays } from "lucide-react";
import type { AppConfig, Availability } from "../lib/api";
import {
  addDaysLocal,
  countNights,
  formatFriendlyDate,
  formatIsoLocal,
  hasBlockedNightInRange,
  parseIsoLocal,
  startOfDayLocal,
} from "../lib/dates";

type BookingCalendarProps = {
  availability: Availability;
  config: AppConfig;
  selected: DateRange | undefined;
  onSelectRange: (range: DateRange | undefined) => void;
  today?: Date;
  isLoading?: boolean;
};

export function BookingCalendar({
  availability,
  config,
  selected,
  onSelectRange,
  today,
  isLoading = false,
}: BookingCalendarProps) {
  const [defaultToday] = useState(() => startOfDayLocal(new Date()));
  const baseToday = useMemo(() => (today ? startOfDayLocal(today) : defaultToday), [today, defaultToday]);
  const maxCheckIn = useMemo(() => addDaysLocal(baseToday, config.advanceDays), [baseToday, config.advanceDays]);
  const maxCalendarDate = useMemo(
    () => addDaysLocal(maxCheckIn, config.maxNights),
    [maxCheckIn, config.maxNights],
  );

  const [months, setMonths] = useState<number>(() =>
    typeof window !== "undefined" && window.innerWidth >= 768 ? 2 : 1,
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onResize = () => setMonths(window.innerWidth >= 768 ? 2 : 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const bookedSet = useMemo(() => new Set(availability.booked), [availability.booked]);
  const pendingSet = useMemo(() => new Set(availability.pending), [availability.pending]);
  const occupiedSet = useMemo(() => {
    const merged = new Set<string>(availability.booked);
    availability.pending.forEach((d) => merged.add(d));
    return merged;
  }, [availability]);

  const bookedDates = useMemo(() => availability.booked.map(parseIsoLocal), [availability.booked]);
  const pendingDates = useMemo(() => availability.pending.map(parseIsoLocal), [availability.pending]);

  const choosingCheckout = Boolean(selected?.from && !selected?.to);

  const isDisabledDay = (day: Date): boolean => {
    const d = startOfDayLocal(day);
    if (d < baseToday) return true;
    const iso = formatIsoLocal(d);

    if (choosingCheckout && selected?.from) {
      const ci = startOfDayLocal(selected.from);
      if (d > ci && countNights(ci, d) <= config.maxNights) {
        // Allow checkout on a booked/pending day (same-day turnover) if prior nights are free
        return hasBlockedNightInRange(ci, d, occupiedSet);
      }
    }

    if (d > maxCheckIn) return true;
    return occupiedSet.has(iso);
  };

  function handleSelect(nextRange: DateRange | undefined, triggerDay: Date) {
    setNotice(null);
    const clicked = startOfDayLocal(triggerDay);

    // If user already had a complete range and clicks a new day, start fresh from clicked day
    if (selected?.from && selected?.to) {
      if (clicked > maxCheckIn) {
        setNotice(`Bookings open up to ${config.advanceDays} days ahead`);
        return;
      }
      if (occupiedSet.has(formatIsoLocal(clicked))) {
        setNotice("That date is already taken. Please pick an available check-in date.");
        return;
      }
      onSelectRange({ from: clicked, to: undefined });
      return;
    }

    if (!nextRange?.from) {
      onSelectRange(undefined);
      return;
    }

    const from = startOfDayLocal(nextRange.from);
    if (from > maxCheckIn) {
      setNotice(`Bookings open up to ${config.advanceDays} days ahead`);
      return;
    }

    if (!nextRange.to || nextRange.to.getTime() === nextRange.from.getTime()) {
      if (occupiedSet.has(formatIsoLocal(from))) {
        setNotice("That check-in night is already booked or pending.");
        return;
      }
      onSelectRange({ from, to: undefined });
      return;
    }

    const to = startOfDayLocal(nextRange.to);
    const nights = countNights(from, to);

    if (nights > config.maxNights) {
      // Keep check-in calm and prompt the user about max nights
      setNotice(`Max ${config.maxNights} nights per booking — pick a check-out within ${config.maxNights} nights.`);
      onSelectRange({ from, to: undefined });
      return;
    }

    if (hasBlockedNightInRange(from, to, occupiedSet)) {
      setNotice("That range crosses a booked or pending night. Please choose consecutive available nights.");
      onSelectRange({ from, to: undefined });
      return;
    }

    onSelectRange({ from, to });
  }

  const nights =
    selected?.from && selected?.to ? countNights(selected.from, selected.to) : 0;

  return (
    <div className="royal-card bg-ivory/95 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-saffron/35 pb-4">
        <div className="flex items-center gap-2.5 text-aubergine">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-saffron/45 bg-aubergine text-saffron">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
          </span>
          <h3 className="font-display text-xl font-semibold">Select check-in &amp; check-out</h3>
        </div>
        {isLoading && <span className="text-xs font-medium text-ink/60">Updating calendar…</span>}
      </div>

      <div className="mt-4 flex justify-center overflow-x-auto">
        <DayPicker
          mode="range"
          numberOfMonths={months}
          selected={selected}
          onSelect={handleSelect}
          startMonth={baseToday}
          endMonth={maxCalendarDate}
          disabled={isDisabledDay}
          modifiers={{
            booked: bookedDates,
            pending: pendingDates,
            available: (day: Date) => {
              const d = startOfDayLocal(day);
              const iso = formatIsoLocal(d);
              return d >= baseToday && d <= maxCheckIn && !bookedSet.has(iso) && !pendingSet.has(iso);
            },
          }}
          modifiersClassNames={{
            booked: "day-booked",
            pending: "day-pending",
            available: "day-available",
            selected: "day-selected",
          }}
          className="vrindavan-rdp"
        />
      </div>

      <div aria-live="polite" className="mt-4 min-h-[24px]">
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-saffron/50 bg-saffron/15 px-3.5 py-2 text-sm text-ink">
            <AlertCircle className="h-4 w-4 shrink-0 text-aubergine" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {selected?.from && (
        <div className="mt-3 rounded-2xl border border-saffron/45 bg-gradient-to-r from-blush/70 to-ivory px-4 py-3 text-sm text-aubergine shadow-sm">
          {selected.to ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-base font-semibold">
                {formatFriendlyDate(selected.from)} → {formatFriendlyDate(selected.to)}
              </span>
              <span className="rounded-full border border-saffron/55 bg-aubergine px-3.5 py-0.5 text-xs font-semibold text-saffron">
                {nights} night{nights === 1 ? "" : "s"}
              </span>
            </div>
          ) : (
            <span>
              Check-in: <strong>{formatFriendlyDate(selected.from)}</strong> — now select check-out (1 or{" "}
              {config.maxNights} nights).
            </span>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-saffron/20 pt-4 text-xs text-ink/80">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-3.5 rounded bg-lavender border border-aubergine/30" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-3.5 rounded bg-rose/20 border border-rose/40" />
          Booked (unavailable)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-3.5 w-3.5 rounded border border-dashed border-[#c87b12]"
            style={{
              background:
                "repeating-linear-gradient(-45deg, rgba(242,169,59,0.35), rgba(242,169,59,0.35) 3px, #fff8f0 3px, #fff8f0 6px)",
            }}
          />
          Pending approval
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-3.5 rounded bg-aubergine" />
          Selected
        </span>
      </div>
    </div>
  );
}
