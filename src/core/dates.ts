// dates.ts - Gregorian helpers + ISO <-> Date conversion.
import { getGlobalConfig, isHebrewLocale } from './config';
import type { ISODate, MonthFormat, PickerOptions } from './types';

/** A number as two digits: 7 → "07". */
export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** "HH:mm[:ss]" → [hours, minutes, seconds]; a missing or broken part is 0. */
export function parseTime(time: string | null | undefined): [number, number, number] {
  const p = (time || '').split(':').map((n) => parseInt(n, 10) || 0);
  return [p[0] || 0, p[1] || 0, p[2] || 0];
}

/** → "HH:mm" or "HH:mm:ss". Each part wraps around its range: hour 24 is 00,
 * minute -1 is 59. */
export function formatTime(h: number, m: number, s: number, seconds: boolean): string {
  const part = (n: number, size: number): string => pad2(((n % size) + size) % size);
  return `${part(h, 24)}:${part(m, 60)}` + (seconds ? `:${part(s, 60)}` : '');
}

/** The date `n` days after `d` (before it, for a negative `n`). */
export function addDays(d: Date, n: number): Date {
  const out = new Date(d); // not `new Date(y, …)`: that reads years 0–99 as 19xx
  out.setDate(out.getDate() + n);
  return out;
}

/** Split an ISO date (year may be negative, e.g. "-3760-09-07") into numbers. */
function splitISO(s: ISODate): [number, number, number] | null {
  const m = String(s).match(/^(-?\d+)-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  return [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
}

/** "YYYY-MM-DD" → local Date (or null). Supports negative (BCE) years. */
export function parseISO(s: ISODate | null | undefined): Date | null {
  if (!s) return null;
  const p = splitISO(s);
  if (!p || !p[1] || !p[2] || isNaN(p[0])) return null;
  const d = new Date(p[0], p[1] - 1, p[2]);
  d.setFullYear(p[0]); // undo the 0–99 → 19xx remap of the Date(year, …) form
  return d;
}

/** Local Date → "YYYY-MM-DD". Negative (BCE) years keep their sign: "-3760-09-07". */
export function toISO(date: Date | null | undefined): ISODate {
  if (!date) return '';
  const y = date.getFullYear();
  const ys = y < 0 ? '-' + String(-y).padStart(4, '0') : String(y).padStart(4, '0');
  return `${ys}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * The Hebrew calendar epoch — 1 Tishrei of Hebrew year 1, i.e. 7 September
 * 3761 BCE (proleptic Gregorian, astronomical year -3760). This is the hard
 * floor of the picker: earlier dates can't be selected or navigated to.
 */
export const MIN_DATE: Date = (() => {
  const d = new Date(2000, 8, 7);
  d.setFullYear(-3760);
  return d;
})();
export const MIN_ISO: ISODate = toISO(MIN_DATE);

/** Clamp a Date to the supported floor (the Hebrew epoch). */
export function clampToMin(d: Date): Date {
  return d.getTime() < MIN_DATE.getTime() ? new Date(MIN_DATE) : d;
}

/** A month by its number, its name or both, as `format` says. */
export function monthText(n: number, name: string, format: MonthFormat = 'name', leadingZero = true): string {
  const num = leadingZero ? pad2(n) : String(n);
  if (format === 'number') return num;
  return format === 'number-name' ? `${num} ${name}` : name;
}

/** The 12 Gregorian months: names ("פברואר"), numbers ("02") or both, with a short
 * name ("02 פבר"; "2 פבר" without `leadingZero`). Default locale: the global config's. */
export function gregMonthNames(
  locale: string = getGlobalConfig().locale,
  format: MonthFormat = 'name',
  leadingZero = true
): string[] {
  const short = format === 'number-name';
  // Intl's short Hebrew names are uneven ("ינו׳", "מרץ", "יוני"); ours are three letters.
  const cut = short && isHebrewLocale(locale);
  const fmt = new Intl.DateTimeFormat(locale, { month: short && !cut ? 'short' : 'long' });
  return Array.from({ length: 12 }, (_, i) => {
    const name = fmt.format(new Date(2021, i, 1));
    return monthText(i + 1, cut ? name.slice(0, 3) : name, format, leadingZero);
  });
}

/** Midnight-safe local Date for ANY year (0–99 and BCE included), or null when
 * the day doesn't exist (31 February). `month` is 1-based. */
function realDate(y: number, month: number, day: number): Date | null {
  const d = new Date(2000, month - 1, day);
  d.setFullYear(y, month - 1, day);
  return d.getMonth() === month - 1 && d.getDate() === day ? d : null;
}

/** Numbers → ISO date, or '' when the day doesn't exist. `month` is 1-based. */
export function makeISO(y: number, month: number, day: number): ISODate {
  return toISO(realDate(y, month, day));
}

/**
 * Split a stored value into its date and "HH:mm:ss" time ('' when it has none).
 * Accepts "YYYY-MM-DD", "YYYY-MM-DDTHH:mm[:ss]", the SQL form with a space, and
 * instants with a zone ("…T21:00:00.000Z", "…+03:00"), which become LOCAL time —
 * a server that serializes local midnight as UTC would otherwise show the
 * previous day.
 */
export function splitDateTime(value: string | null | undefined): { date: ISODate; time: string } {
  const s = String(value ?? '').trim();
  const m = s.match(
    /^(-?\d+-\d{1,2}-\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i
  );
  if (!m || !parseISO(m[1])) return { date: '', time: '' };
  if (m[5]) {
    const instant = new Date(s.replace(' ', 'T'));
    if (!isNaN(instant.getTime())) {
      const t = [instant.getHours(), instant.getMinutes(), instant.getSeconds()];
      return { date: toISO(instant), time: t.map(pad2).join(':') };
    }
  }
  const date = toISO(parseISO(m[1]));
  return { date, time: m[2] ? `${m[2].padStart(2, '0')}:${m[3]}:${m[4] || '00'}` : '' };
}

/** Whether the span [first, last] has no day inside [min, max] (or lies before
 * the calendar's floor). For a single day pass it twice. Time parts of the
 * limits are ignored, so `min: "2026-06-10T00:00"` keeps 10 June selectable. */
export function isOutOfRange(
  first: ISODate,
  last: ISODate,
  min?: ISODate | null,
  max?: ISODate | null
): boolean {
  if (compareISO(last, MIN_ISO) < 0) return true;
  const lo = splitDateTime(min).date;
  const hi = splitDateTime(max).date;
  return (!!lo && compareISO(last, lo) < 0) || (!!hi && compareISO(first, hi) > 0);
}

/** Whether [first, last] (one day: pass it twice) is blocked by the app's own rules. */
export function isBlocked(
  first: ISODate,
  last: ISODate,
  rules: Pick<PickerOptions, 'disabledDates' | 'isDateDisabled'>
): boolean {
  if (rules.isDateDisabled?.(first)) return true;
  return !!rules.disabledDates?.some((d) => {
    const [from, to] = typeof d === 'string' ? [d, d] : [d.start, d.end];
    return compareISO(from, first) <= 0 && compareISO(last, to) <= 0;
  });
}

/** Compare two ISO dates: -1, 0, 1. Empty strings sort first. Numeric-aware,
 * so negative (BCE) years order correctly ("-3760-…" < "-0100-…" < "2026-…"). */
export function compareISO(a: ISODate, b: ISODate): number {
  if (a === b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  const pa = splitISO(a);
  const pb = splitISO(b);
  if (pa && pb) {
    for (let i = 0; i < 3; i++) {
      if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
    }
    // Same calendar day — fall through to compare any trailing time part.
  }
  return a < b ? -1 : a > b ? 1 : 0;
}
