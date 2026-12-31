// hebrew.ts - Hebrew calendar engine. Zero runtime dependencies.
//
// The dates come from the fixed arithmetic of the Hebrew calendar, not from
// Intl: some engines get a year wrong (ICU 74, in Node 18, is a day off through 5806),
// so the answer would depend on the browser. Intl only supplies month names.
import type { HebrewMonth, HebrewMonthNumbering, HebrewParts } from './types';
import { getGlobalConfig } from './config';

const monthFmtCache: Record<string, Intl.DateTimeFormat> = {};
function hebMonthFmt(locale: string): Intl.DateTimeFormat {
  return (monthFmtCache[locale] ??= new Intl.DateTimeFormat(locale + '-u-ca-hebrew', {
    month: 'long'
  }));
}

const monthNameCache: Record<string, string> = {};

// ===== Gematria =====
const G_HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
const G_TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const G_ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];

function gematriaThree(n: number): string {
  let h = Math.floor(n / 100);
  const rest = n % 100;
  let out = '';
  while (h > 9) {
    out += 'תתק';
    h -= 9;
  }
  out += G_HUNDREDS[h];
  const t = Math.floor(rest / 10);
  const o = rest % 10;
  // 15 → טו, 16 → טז (avoid spelling Divine names יה / יו)
  if (t === 1 && o === 5) out += 'טו';
  else if (t === 1 && o === 6) out += 'טז';
  else out += G_TENS[t] + G_ONES[o];
  return out;
}

function insertGershayim(s: string): string {
  if (s.length === 0) return s;
  if (s.length === 1) return s + '׳';
  return s.slice(0, -1) + '״' + s.slice(-1);
}

/** Convert a Hebrew year (e.g. 5786) to gematria, e.g. "תשפ״ו". Thousands stripped. */
export function hebYearGematria(y: number): string {
  const inThousand = y % 1000;
  if (inThousand === 0) return String(y);
  return insertGershayim(gematriaThree(inThousand));
}

/**
 * Hebrew year WITH the thousands (millennium) prefix, e.g.
 * 5786 → "ה׳תשפ״ו" (the ה׳ marks the 5th millennium), 6786 → "ו׳תשפ״ו".
 * Falls back to the plain form for years outside the א׳–ט׳ (1000–9999) range.
 */
export function hebYearGematriaFull(y: number): string {
  const thousands = Math.floor(y / 1000);
  const rest = y % 1000;
  if (thousands < 1 || thousands > 9) return hebYearGematria(y);
  const prefix = G_ONES[thousands] + '׳';
  if (rest === 0) return prefix;
  return prefix + insertGershayim(gematriaThree(rest));
}

const LETTER_VALUES: Record<string, number> = {
  א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ך: 20, ל: 30, מ: 40, ם: 40,
  נ: 50, ן: 50, ס: 60, ע: 70, פ: 80, ף: 80, צ: 90, ץ: 90, ק: 100, ר: 200, ש: 300, ת: 400
};

/**
 * A Hebrew year written in letters → its number: "תשפ״ז" → 787, "ה׳תשפ״ז" → 5787.
 * `full` says whether the thousands were written (a small letter before a larger
 * one); without them the caller picks the millennium. Geresh marks are ignored.
 * Null when the text has no Hebrew letters.
 */
export function parseHebYear(text: string): { year: number; full: boolean } | null {
  const values = [...text].map((c) => LETTER_VALUES[c]).filter((v) => v !== undefined);
  if (!values.length) return null;
  const full = values.length > 1 && values[0] < 10 && values[1] > values[0];
  const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
  return full ? { year: values[0] * 1000 + sum(values.slice(1)), full } : { year: sum(values), full };
}

/** Convert a Hebrew day-of-month (1–30) to gematria with geresh/gershayim. */
export function hebDayGematria(d: number): string {
  if (d < 1 || d > 30) return String(d);
  if (d === 15) return 'ט״ו';
  if (d === 16) return 'ט״ז';
  if (d < 10) return G_ONES[d] + '׳';
  if (d === 10) return 'י׳';
  if (d === 20) return 'כ׳';
  if (d === 30) return 'ל׳';
  const t = Math.floor(d / 10);
  const o = d % 10;
  return G_TENS[t] + '״' + G_ONES[o];
}

// ===== Calendar arithmetic =====
// Days are counted from 1970-01-01, by the calendar date alone, so the time of
// day and Daylight Saving Time never matter.
const DAY_MS = 864e5;
const EPOCH_DAY = -2092590; // 1 Tishrei, year 1

function dayNumber(date: Date): number {
  // setUTCFullYear(): Date.UTC() would read the years 0-99 as 1900-1999.
  return new Date(0).setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

/** Local noon of a day number (noon exists on every day, in every timezone). */
function dateOfDay(day: number): Date {
  const utc = new Date(day * DAY_MS);
  const d = new Date(2000, 0, 1, 12);
  d.setFullYear(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  return d;
}

/** Days from the epoch to the molad of Tishrei, moved off Sunday, Wednesday and
 * Friday, and to the next day when the molad is at noon or later. */
function moladDay(hebYear: number): number {
  const months = Math.floor((235 * hebYear - 234) / 19);
  const day = 29 * months + Math.floor((12084 + 13753 * months) / 25920);
  const weekday = (((day + 1) % 7) + 7) % 7; // 0 = Sunday
  return weekday === 0 || weekday === 3 || weekday === 5 ? day + 1 : day;
}

/** Day number of 1 Tishrei. The last two postponements keep every year at a
 * legal length (353-355 or 383-385 days). */
function newYearDay(hebYear: number): number {
  const day = moladDay(hebYear);
  if (moladDay(hebYear + 1) - day === 356) return EPOCH_DAY + day + 2;
  if (day - moladDay(hebYear - 1) === 382) return EPOCH_DAY + day + 1;
  return EPOCH_DAY + day;
}

/** Gregorian Date → Hebrew parts (year, month id, day). */
export function gregToHebParts(date: Date): HebrewParts {
  const day = dayNumber(date);
  let year = Math.floor((day - EPOCH_DAY) / 365.2468) + 1;
  while (newYearDay(year) > day) year--;
  while (newYearDay(year + 1) <= day) year++;
  let left = day - newYearDay(year);
  const { months } = yearStructure(year);
  let i = 0;
  while (left >= months[i].days) left -= months[i++].days;
  return { year, month: months[i].num, day: left + 1 };
}

/** Localized long month name for a Gregorian Date, e.g. "ניסן".
 * Normalizes the double-vav spelling to a single vav (חשוון→חשון, סיוון→סיון). */
export function hebMonthName(date: Date, locale: string = getGlobalConfig().locale): string {
  const { month } = gregToHebParts(date);
  // Named from the middle of the same month in a year every engine agrees on.
  const year = month === 'Adar' ? 5785 : 5784;
  return (monthNameCache[`${month}|${locale}`] ??= hebMonthFmt(locale)
    .format(hebToGreg(year, month, 15)!)
    .replace(/וון/g, 'ון'));
}

/** Number of the Hebrew month a date is in, counted from Tishrei (1-12, or 1-13 in a
 * leap year) or from Nisan (Adar and Adar I are 12, Adar II is 13). */
export function hebMonthNumber(date: Date, from: HebrewMonthNumbering = 'tishrei'): number {
  const { year, month } = gregToHebParts(date);
  const { months } = yearStructure(year);
  const at = months.findIndex((m) => m.num === month);
  if (from !== 'nisan') return at + 1;
  const nisan = months.findIndex((m) => m.num === 'Nisan');
  return at >= nisan ? at - nisan + 1 : at + 7;
}

/** Full Hebrew label, e.g. "ט״ו ניסן תשפ״ו". */
export function hebFullString(date: Date, locale?: string): string {
  const p = gregToHebParts(date);
  return `${hebDayGematria(p.day)} ${hebMonthName(date, locale)} ${hebYearGematria(p.year)}`;
}

// ===== Year structure (cached per Hebrew year; month names per locale) =====
interface HebrewYear {
  months: HebrewMonth[];
  leap: boolean;
}
const yearCache: Record<number, HebrewYear> = {};
const namedCache: Record<string, HebrewYear> = {};

/** The month list for a Hebrew year, with month names in `locale` (default: the
 * global config's). */
export function buildYear(hebYear: number, locale: string = getGlobalConfig().locale): HebrewYear {
  return (namedCache[`${hebYear}|${locale}`] ??= {
    leap: yearStructure(hebYear).leap,
    months: yearStructure(hebYear).months.map((m) => ({ ...m, name: hebMonthName(m.firstGreg, locale) }))
  });
}

/** The locale-independent structure of a Hebrew year. */
function yearStructure(hebYear: number): HebrewYear {
  if (yearCache[hebYear]) return yearCache[hebYear];
  let day = newYearDay(hebYear);
  const length = newYearDay(hebYear + 1) - day;
  const leap = length > 355;
  const lengths: [string, number][] = [
    ['Tishri', 30],
    ['Heshvan', length % 10 === 5 ? 30 : 29],
    ['Kislev', length % 10 === 3 ? 29 : 30],
    ['Tevet', 29],
    ['Shevat', 30],
    ...((leap ? [['Adar I', 30], ['Adar II', 29]] : [['Adar', 29]]) as [string, number][]),
    ['Nisan', 30],
    ['Iyar', 29],
    ['Sivan', 30],
    ['Tamuz', 29],
    ['Av', 30],
    ['Elul', 29]
  ];
  const months = lengths.map(([num, days]) => {
    // The name is localized on the way out — see getMonthsForYear()
    const month: HebrewMonth = { num, name: '', firstGreg: dateOfDay(day), days };
    day += days;
    return month;
  });
  return (yearCache[hebYear] = { months, leap });
}

/** Hebrew (year, monthId, day) → Gregorian Date. Returns null for unknown month. */
export function hebToGreg(
  hebYear: number,
  monthNum: string,
  day: number
): Date | null {
  const m = yearStructure(hebYear).months.find((mm) => mm.num === monthNum);
  if (!m) return null;
  const clamped = Math.max(1, Math.min(m.days, day));
  const d = new Date(m.firstGreg);
  d.setDate(d.getDate() + (clamped - 1));
  return d;
}

export function getMonthsForYear(hebYear: number, locale?: string): HebrewMonth[] {
  return buildYear(hebYear, locale).months;
}

export function isLeapYear(hebYear: number): boolean {
  return yearStructure(hebYear).leap;
}

/** The same month in another Hebrew year. Across a leap/common boundary the real
 * Adar (where Purim falls) is kept: Adar ↔ Adar II, and Adar I → Adar. */
export function sameHebMonthInYear(hebYear: number, monthNum: string): HebrewMonth {
  const months = yearStructure(hebYear).months;
  return (
    months.find((m) => m.num === monthNum) ??
    months.find((m) => m.num === (monthNum === 'Adar' ? 'Adar II' : 'Adar')) ??
    months[0]
  );
}

/** Month+year header in gematria, e.g. "תשרי תשפ״ו". */
export function hebMonthYearLabel(date: Date, locale?: string): string {
  const p = gregToHebParts(date);
  return `${hebMonthName(date, locale)} ${hebYearGematria(p.year)}`;
}
