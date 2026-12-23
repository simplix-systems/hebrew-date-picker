// jewish-events.ts - Religious Jewish holidays, Rosh Chodesh and Parashat HaShavua.
//
// Scope: traditional/religious dates ONLY. Modern Israeli State observances
// (Yom HaAtzmaut, Yom HaShoah, Yom HaZikaron, Yom Yerushalayim) are intentionally
// excluded — only Torah/rabbinic dates such as Chanukah, Purim, Tu BiShvat, etc.
//
// Calendar: Eretz Yisrael custom (single-day Yom Tov; Shmini Atzeret = Simchat
// Torah on 22 Tishri).
import {
  gregToHebParts as intlHebParts,
  getMonthsForYear,
  isLeapYear,
  hebMonthName,
  hebToGreg
} from './hebrew';
import type { HebrewParts, JewishEvent } from './types';

/** Intl spells this month "Tamuz" (CLDR) on current engines and "Tammuz" on some
 * others; the tables below use one spelling. */
function gregToHebParts(date: Date): HebrewParts {
  const p = intlHebParts(date);
  return p.month === 'Tamuz' ? { ...p, month: 'Tammuz' } : p;
}

/** Event names are Hebrew whatever the UI locale is. */
const NAMES_LOCALE = 'he-IL';

/** Options affecting which events are returned. */
export interface EventsOptions {
  /** Diaspora (chutz la'aretz) custom: 2-day Yom Tov + Diaspora parashot. */
  diaspora?: boolean;
}

// Holidays keyed by Intl Hebrew month id, then Hebrew day-of-month.
const HOLIDAYS: Record<string, Record<number, JewishEvent>> = {
  Tishri: {
    1: { name: 'ראש השנה א׳', type: 'yomtov' },
    2: { name: 'ראש השנה ב׳', type: 'yomtov' },
    3: { name: 'צום גדליה', type: 'fast' },
    10: { name: 'יום הכיפורים', type: 'yomtov' },
    15: { name: 'סוכות א׳', type: 'yomtov' },
    16: { name: 'חוה״מ סוכות', type: 'cholhamoed' },
    17: { name: 'חוה״מ סוכות', type: 'cholhamoed' },
    18: { name: 'חוה״מ סוכות', type: 'cholhamoed' },
    19: { name: 'חוה״מ סוכות', type: 'cholhamoed' },
    20: { name: 'חוה״מ סוכות', type: 'cholhamoed' },
    21: { name: 'הושענא רבה', type: 'cholhamoed' },
    22: { name: 'שמיני עצרת / שמחת תורה', type: 'yomtov' }
  },
  Tevet: {
    10: { name: 'עשרה בטבת', type: 'fast' }
  },
  Shevat: {
    15: { name: 'ט״ו בשבט', type: 'minor' }
  },
  Adar: {
    13: { name: 'תענית אסתר', type: 'fast' },
    14: { name: 'פורים', type: 'minor' },
    15: { name: 'שושן פורים', type: 'minor' }
  },
  'Adar I': {
    14: { name: 'פורים קטן', type: 'minor' },
    15: { name: 'שושן פורים קטן', type: 'minor' }
  },
  'Adar II': {
    13: { name: 'תענית אסתר', type: 'fast' },
    14: { name: 'פורים', type: 'minor' },
    15: { name: 'שושן פורים', type: 'minor' }
  },
  Nisan: {
    14: { name: 'ערב פסח', type: 'minor' },
    15: { name: 'פסח א׳', type: 'yomtov' },
    16: { name: 'חוה״מ פסח', type: 'cholhamoed' },
    17: { name: 'חוה״מ פסח', type: 'cholhamoed' },
    18: { name: 'חוה״מ פסח', type: 'cholhamoed' },
    19: { name: 'חוה״מ פסח', type: 'cholhamoed' },
    20: { name: 'חוה״מ פסח', type: 'cholhamoed' },
    21: { name: 'שביעי של פסח', type: 'yomtov' }
  },
  Iyar: {
    14: { name: 'פסח שני', type: 'minor' },
    18: { name: 'ל״ג בעומר', type: 'minor' }
  },
  Sivan: {
    6: { name: 'שבועות', type: 'yomtov' }
  },
  Tammuz: {
    17: { name: 'י״ז בתמוז', type: 'fast' }
  },
  Av: {
    9: { name: 'תשעה באב', type: 'fast' },
    15: { name: 'ט״ו באב', type: 'minor' }
  }
};


// Diaspora (chutz la'aretz) second-day Yom Tov overlay. Applied on top of the
// Eretz-Yisrael table when `diaspora` is set. Only the differing days appear.
const HOLIDAYS_DIASPORA: Record<string, Record<number, JewishEvent>> = {
  Tishri: {
    16: { name: 'סוכות ב׳', type: 'yomtov' },
    22: { name: 'שמיני עצרת', type: 'yomtov' },
    23: { name: 'שמחת תורה', type: 'yomtov' }
  },
  Nisan: {
    16: { name: 'פסח ב׳', type: 'yomtov' },
    22: { name: 'אחרון של פסח', type: 'yomtov' }
  },
  Sivan: {
    7: { name: 'שבועות ב׳', type: 'yomtov' }
  }
};

const CHANUKAH_DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ז׳', 'ח׳'];

/** Chanukah: eight days from 25 Kislev. Kislev has 29 or 30 days, so the last
 * day is 2 or 3 Tevet depending on the year. */
function getChanukah(p: HebrewParts): JewishEvent | null {
  if (p.month !== 'Kislev' && p.month !== 'Tevet') return null;
  let day = p.day;
  if (p.month === 'Tevet') day += getMonthsForYear(p.year).find((m) => m.num === 'Kislev')!.days;
  const nth = CHANUKAH_DAYS[day - 25];
  return nth ? { name: `חנוכה ${nth}`, type: 'chanukah' } : null;
}

/** Holiday for a Gregorian date (with fast-day postponement rules), or null. */
export function getHoliday(
  date: Date,
  opts: EventsOptions = {}
): JewishEvent | null {
  const p = gregToHebParts(date);
  const monthHolidays = HOLIDAYS[p.month];
  let holiday: JewishEvent | null = (monthHolidays && monthHolidays[p.day]) || getChanukah(p);
  if (opts.diaspora) {
    const d = HOLIDAYS_DIASPORA[p.month];
    if (d && d[p.day]) holiday = d[p.day];
  }

  if (date.getDay() === 6) {
    // On Shabbat the fast is not observed; revert to Shabbat display.
    if (
      (p.month === 'Tishri' && p.day === 3) ||
      (p.month === 'Tammuz' && p.day === 17) ||
      (p.month === 'Av' && p.day === 9) ||
      ((p.month === 'Adar' || p.month === 'Adar II') && p.day === 13)
    ) {
      holiday = null;
    }
  } else {
    if (date.getDay() === 0) {
      // Sunday postponements
      if (p.month === 'Tishri' && p.day === 4) {
        const prev = new Date(date);
        prev.setDate(prev.getDate() - 1);
        if (prev.getDay() === 6) return { name: 'צום גדליה (נדחה)', type: 'fast' };
      }
      if (p.month === 'Tammuz' && p.day === 18) {
        const prev = new Date(date);
        prev.setDate(prev.getDate() - 1);
        if (prev.getDay() === 6) return { name: 'י״ז בתמוז (נדחה)', type: 'fast' };
      }
      if (p.month === 'Av' && p.day === 10) {
        const prev = new Date(date);
        prev.setDate(prev.getDate() - 1);
        if (prev.getDay() === 6) return { name: 'תשעה באב (נדחה)', type: 'fast' };
      }
    }
    if (date.getDay() === 4) {
      // Taanit Esther brought forward to Thursday 11 Adar when 13 is Shabbat.
      if ((p.month === 'Adar' || p.month === 'Adar II') && p.day === 11) {
        const d13 = new Date(date);
        d13.setDate(d13.getDate() + 2);
        if (d13.getDay() === 6) return { name: 'תענית אסתר (מוקדם)', type: 'fast' };
      }
    }
  }
  return holiday;
}

/** Rosh Chodesh for a Gregorian date, or null. */
export function getRoshChodesh(date: Date): JewishEvent | null {
  const p = gregToHebParts(date);
  if (p.day === 1) {
    if (p.month === 'Tishri') return null; // Rosh Hashanah, not "Rosh Chodesh"
    return { name: 'ראש חודש ' + hebMonthName(date, NAMES_LOCALE), type: 'roshchodesh' };
  }
  if (p.day === 30) {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    const np = gregToHebParts(next);
    if (np.day === 1 && np.month !== 'Tishri') {
      return { name: 'ראש חודש ' + hebMonthName(next, NAMES_LOCALE), type: 'roshchodesh' };
    }
  }
  return null;
}

// ===== Parashat HaShavua =====
const PARASHOT: (string | null)[] = [
  null, 'בראשית', 'נח', 'לך לך', 'וירא', 'חיי שרה', 'תולדות', 'ויצא', 'וישלח',
  'וישב', 'מקץ', 'ויגש', 'ויחי', 'שמות', 'וארא', 'בא', 'בשלח', 'יתרו', 'משפטים',
  'תרומה', 'תצוה', 'כי תשא', 'ויקהל', 'פקודי', 'ויקרא', 'צו', 'שמיני', 'תזריע',
  'מצורע', 'אחרי מות', 'קדושים', 'אמור', 'בהר', 'בחוקותי', 'במדבר', 'נשא',
  'בהעלותך', 'שלח', 'קרח', 'חוקת', 'בלק', 'פינחס', 'מטות', 'מסעי', 'דברים',
  'ואתחנן', 'עקב', 'ראה', 'שופטים', 'כי תצא', 'כי תבוא', 'נצבים', 'וילך',
  'האזינו', 'וזאת הברכה'
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function toISOlocal(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

// A Shabbat that coincides with a Yom Tov / Chol HaMoed reads the festival
// portion, NOT the weekly parasha — so it does not consume a parasha slot.
// Returns the festival-Shabbat label, or null for an ordinary Shabbat.
function festivalShabbatLabel(date: Date, diaspora: boolean): string | null {
  const p = gregToHebParts(date);
  if (p.month === 'Tishri') {
    if (p.day === 1 || p.day === 2) return 'שבת ראש השנה';
    if (p.day === 10) return 'שבת יום הכיפורים';
    if (p.day === 15) return 'שבת סוכות';
    if (diaspora && p.day === 16) return 'שבת סוכות';
    if (p.day >= 16 && p.day <= 21) return 'שבת חול המועד סוכות';
    if (p.day === 22) return 'שבת שמיני עצרת';
    if (diaspora && p.day === 23) return 'שבת שמחת תורה';
  }
  if (p.month === 'Nisan') {
    if (p.day === 15) return 'שבת פסח';
    if (diaspora && p.day === 16) return 'שבת פסח';
    if (p.day >= 16 && p.day <= 20) return 'שבת חול המועד פסח';
    if (p.day === 21) return 'שבת שביעי של פסח';
    if (diaspora && p.day === 22) return 'שבת אחרון של פסח';
  }
  if (p.month === 'Sivan') {
    if (p.day === 6) return 'שבת שבועות';
    if (diaspora && p.day === 7) return 'שבת שבועות';
  }
  return null;
}

const yearParashaCache: Record<string, Record<string, string>> = {};

/** One stretch of the reading year: it ends with parasha `last`, read on the
 * last ordinary Shabbat before `before`. When it has fewer Shabbatot than
 * parashot, `pairs` are joined in this order until it fits. */
interface Segment {
  before: Date;
  last: number;
  pairs: number[];
}

// Build the weekly-parasha schedule for a Torah-reading year (Bereishit after
// Simchat Torah of `hebYear` through Simchat Torah of `hebYear`+1).
//
// Method: festival-anchored segments. In every year the portion before Pesach is
// fixed (Tzav; in a leap year Metzora or Acharei Mot), and so is Devarim before
// Tisha B'Av. Counting the ordinary Shabbatot between anchors forces how many
// pairs are joined in each stretch — so a common year whose Pesach is late reads
// Vayakhel and Pekudei apart (5785), and Israel splits Behar-Bechukotai when 22
// Nisan is an ordinary Shabbat there. V'Zot HaBracha (54) is read only on Simchat
// Torah and never on a Shabbat, so the weekly cycle covers parashot 1..53.
function buildYearParashot(
  hebYear: number,
  diaspora: boolean
): Record<string, string> {
  const cacheKey = `${hebYear}:${diaspora ? 'd' : 'i'}`;
  if (yearParashaCache[cacheKey]) return yearParashaCache[cacheKey];

  const on = (year: number, month: string, day: number): Date => hebToGreg(year, month, day)!;
  // Simchat Torah is 22 Tishri in Israel, 23 in the Diaspora. Bereishit is the
  // first Shabbat strictly after it.
  const simchatTorah = diaspora ? 23 : 22;
  const endDate = on(hebYear + 1, 'Tishri', simchatTorah);

  const result: Record<string, string> = {};
  // Festival Shabbatot are labeled and consume no parasha; the rest carry one.
  const shabbatot: Date[] = [];
  const cur = on(hebYear, 'Tishri', simchatTorah);
  cur.setDate(cur.getDate() + 1);
  while (cur.getDay() !== 6) cur.setDate(cur.getDate() + 1);
  for (; cur <= endDate; cur.setDate(cur.getDate() + 7)) {
    const fest = festivalShabbatLabel(cur, diaspora);
    if (fest) result[toISOlocal(cur)] = fest;
    else shabbatot.push(new Date(cur));
  }

  const leap = isLeapYear(hebYear);
  const pesach = on(hebYear, 'Nisan', 15);
  const beforePesach = shabbatot.filter((d) => d < pesach).length;
  const segments: Segment[] = [
    // A leap year joins nothing before the summer, so its anchor is the count itself.
    { before: pesach, last: leap ? beforePesach : 25, pairs: [22] },
    // Pesach → Tisha B'Av. The spring pairs exist only in a common year; the
    // summer ones (Matot-Masei, then Chukat-Balak) fill what is still missing.
    { before: on(hebYear, 'Av', 10), last: 44, pairs: leap ? [42, 39] : springPairs(hebYear, diaspora) },
    { before: new Date(endDate.getTime() + 1), last: 53, pairs: [51] }
  ];

  let para = 1;
  let i = 0;
  for (const seg of segments) {
    let end = i;
    while (end < shabbatot.length && shabbatot[end] < seg.before) end++;
    const missing = seg.last - para + 1 - (end - i);
    const joined = new Set(seg.pairs.slice(0, Math.max(0, missing)));
    for (; i < end && para <= 53; i++) {
      const pair = joined.has(para);
      result[toISOlocal(shabbatot[i])] = pair
        ? `${PARASHOT[para]}-${PARASHOT[para + 1]}`
        : PARASHOT[para]!;
      para += pair ? 2 : 1;
    }
  }

  yearParashaCache[cacheKey] = result;
  return result;
}

/** Order in which a common year joins pairs between Pesach and Tisha B'Av. Israel
 * gains a Shabbat when Pesach starts on Shabbat (22 Nisan is ordinary there) and
 * spends it on reading Behar and Bechukotai apart, so that pair comes last. */
function springPairs(hebYear: number, diaspora: boolean): number[] {
  const pesachOnShabbat = hebToGreg(hebYear, 'Nisan', 15)!.getDay() === 6;
  return !diaspora && pesachOnShabbat ? [27, 29, 42, 39, 32] : [27, 29, 32, 42, 39];
}

/** Parashat HaShavua label for a Shabbat (Saturday), or null otherwise. */
export function getParasha(
  date: Date,
  opts: EventsOptions = {}
): string | null {
  if (date.getDay() !== 6) return null;
  const diaspora = !!opts.diaspora;
  const p = gregToHebParts(date);
  // A Shabbat on/before Simchat Torah belongs to the previous year's cycle.
  const stDay = diaspora ? 23 : 22;
  let cycleYear = p.year;
  if (p.month === 'Tishri' && p.day <= stDay) cycleYear = p.year - 1;
  const schedule = buildYearParashot(cycleYear, diaspora);
  return schedule[toISOlocal(date)] || null;
}

/** All religious events for a date: holiday, Rosh Chodesh, Shabbat (+parasha). */
export function getDayEvents(
  date: Date,
  opts: EventsOptions = {}
): JewishEvent[] {
  const out: JewishEvent[] = [];
  const holiday = getHoliday(date, opts);
  if (holiday) out.push(holiday);
  const rc = getRoshChodesh(date);
  if (rc) out.push(rc);
  if (date.getDay() === 6) {
    const parasha = getParasha(date, opts);
    // Festival-Shabbat labels already include the word "שבת"; parasha names
    // do not, so only prepend it for the weekly portion.
    const name = !parasha
      ? 'שבת'
      : parasha.startsWith('שבת')
        ? parasha
        : 'שבת ' + parasha;
    out.push({ name, type: 'shabbat' });
  }
  return out;
}
