/** Dates are ISO strings (YYYY-MM-DD) in BC time. Arithmetic runs on UTC midnights so it never crosses a DST edge. */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const TIME_ZONE = 'America/Vancouver';

function envDemoDate(): string | undefined {
  try {
    const v = import.meta.env?.VITE_DEMO_DATE;
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

/** The preview date when the app runs on demo data, else undefined. */
export const DEMO_DATE = envDemoDate();

/** Now. In demo mode, 10:40 a.m. Pacific on the demo date, two hours after the sample data was written. */
export function now(): Date {
  if (DEMO_DATE) return new Date(`${DEMO_DATE}T10:40:00-07:00`);
  return new Date();
}

/** Today's date in BC. */
export function today(): string {
  return isoInZone(now());
}

export function isoInZone(d: Date, timeZone = TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function toUTC(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function fromUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUTC(d);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((toUTC(toIso).getTime() - toUTC(fromIso).getTime()) / 864e5);
}

/** Monday of the week that holds `iso`. */
export function mondayOf(iso: string): string {
  const d = toUTC(iso);
  const back = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -back);
}

export function weekdayName(iso: string): string {
  return WEEKDAYS[toUTC(iso).getUTCDay()] ?? '';
}

export function weekdayShort(iso: string): string {
  return weekdayName(iso).slice(0, 3);
}

export function monthName(iso: string): string {
  return MONTHS[toUTC(iso).getUTCMonth()] ?? '';
}

/** "Saturday, July 18" */
export function longDate(iso: string): string {
  const d = toUTC(iso);
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "July 18" */
export function monthDay(iso: string): string {
  const d = toUTC(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Jul 18" */
export function shortDate(iso: string): string {
  const d = toUTC(iso);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Aug 9", or "Aug 9, 2027" when the year differs from `relativeTo`. */
export function shortDateYear(iso: string, relativeTo: string): string {
  return iso.slice(0, 4) === relativeTo.slice(0, 4) ? shortDate(iso) : `${shortDate(iso)}, ${iso.slice(0, 4)}`;
}

/** Day of the month. */
export function dayOfMonth(iso: string): number {
  return toUTC(iso).getUTCDate();
}

/** "early August", "mid-July", "late June" */
export function partOfMonth(iso: string): string {
  const d = toUTC(iso);
  const day = d.getUTCDate();
  const month = MONTHS[d.getUTCMonth()] ?? '';
  if (day <= 10) return `early ${month}`;
  if (day <= 20) return `mid-${month}`;
  return `late ${month}`;
}

/** "Updated 2 h ago" from an ISO timestamp. */
export function updatedAgo(timestamp: string, at: Date = now()): string {
  const then = new Date(timestamp);
  const mins = Math.max(0, Math.round((at.getTime() - then.getTime()) / 60000));
  if (mins < 2) return 'Updated just now';
  if (mins < 60) return `Updated ${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Updated ${hours} h ago`;
  const thenDay = isoInZone(then);
  if (daysBetween(thenDay, isoInZone(at)) === 1) return 'Updated yesterday';
  return `Updated ${shortDate(thenDay)}`;
}
