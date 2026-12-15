import { addDays, differenceInCalendarDays, format } from "date-fns";

export function formatIsoLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function startOfDayLocal(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDaysLocal(date: Date, days: number): Date {
  return addDays(startOfDayLocal(date), days);
}

export function countNights(checkIn: Date, checkOut: Date): number {
  return differenceInCalendarDays(startOfDayLocal(checkOut), startOfDayLocal(checkIn));
}

export function formatFriendlyDate(date: Date): string {
  return format(date, "EEE d MMM");
}

export function hasBlockedNightInRange(
  checkIn: Date,
  checkOut: Date,
  occupiedIsoNights: Set<string>,
): boolean {
  const nights = countNights(checkIn, checkOut);
  for (let i = 0; i < nights; i++) {
    if (occupiedIsoNights.has(formatIsoLocal(addDaysLocal(checkIn, i)))) {
      return true;
    }
  }
  return false;
}

export function validateClientRange(
  checkIn: Date,
  checkOut: Date,
  today: Date,
  maxNights: number,
  advanceDays: number,
): string | null {
  const ci = startOfDayLocal(checkIn);
  const co = startOfDayLocal(checkOut);
  const t = startOfDayLocal(today);
  const nights = countNights(ci, co);

  if (ci < t) return "Check-in can't be in the past";
  if (nights < 1) return "Check-out must be after check-in";
  if (nights > maxNights) return `Maximum ${maxNights} nights per booking`;
  if (ci > addDaysLocal(t, advanceDays)) return `Bookings open up to ${advanceDays} days ahead`;
  return null;
}
