// value.ts - Values as the app hands them over (ISO strings or Date objects) and
// as the pickers report them back.
import { toISO } from './dates';
import type { DateValue, ISODate, ISOValue, PickerResult, PickerValue } from './types';

/** One date → ISO. A Date stands for the day (and time) it shows in LOCAL time. */
function isoOf(v: DateValue | null | undefined, time: boolean): ISODate {
  if (!(v instanceof Date)) return v || '';
  if (isNaN(v.getTime())) return '';
  const p = (n: number): string => String(n).padStart(2, '0');
  return toISO(v) + (time ? `T${p(v.getHours())}:${p(v.getMinutes())}:${p(v.getSeconds())}` : '');
}

/** A value given by the app → ISO strings, or null when it is empty. */
export function toISOValue(value: PickerValue | undefined, time: boolean): ISOValue {
  if (!value) return null;
  if (typeof value === 'string' || value instanceof Date) return isoOf(value, time) || null;
  const range = { start: isoOf(value.start, time), end: isoOf(value.end, time) };
  return range.start || range.end ? range : null;
}

/** A picker result → the plain value a wrapper reports: an ISO date, a
 * { start, end } pair, or null when it was cleared. */
export function resultValue(r: PickerResult): ISOValue {
  if ('iso' in r) return r.iso || null;
  return r.start || r.end ? { start: r.start, end: r.end } : null;
}
