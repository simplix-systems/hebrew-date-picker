// config.ts - Global configuration for hebrew-datepicker.
//
// Consumers can set global defaults once (e.g. in a Nuxt/Vite plugin or app
// entry point) and every picker instance will inherit them. Per-instance
// options always win over globals.
//
// The package ships one self-contained bundle per entry point (core, vue,
// react, …), so a plain module-level object would exist once PER BUNDLE and
// `setGlobalConfig` from the root entry would never reach the wrappers. The
// state therefore lives on `globalThis`, shared by every copy of this module.
import type { GlobalConfig, PickerLabels, Lang, LangOption } from './types';

/** Hebrew labels (the default). */
export const DEFAULT_LABELS: PickerLabels = {
  gregorianTab: 'לועזי',
  hebrewTab: 'עברי',
  today: 'היום',
  clear: 'נקה',
  confirm: 'אישור',
  rangeStart: 'מתאריך',
  rangeEnd: 'עד תאריך',
  pickMonth: 'בחירת חודש',
  pickYear: 'בחירת שנה',
  prevMonth: 'חודש קודם',
  nextMonth: 'חודש הבא',
  prevYear: 'שנה קודמת',
  nextYear: 'שנה הבאה',
  jumpPrevYear: 'שנה אחורה',
  jumpNextYear: 'שנה קדימה',
  hebrewPreview: 'עברי',
  gregorianPreview: 'לועזי',
  openPicker: 'פתיחת לוח השנה',
  popupTitle: 'לוח שנה',
  pickTime: 'בחירת שעה',
  hour: 'שעות',
  minute: 'דקות',
  second: 'שניות',
  presetToday: 'היום',
  presetYesterday: 'אתמול',
  presetLast7Days: '7 הימים האחרונים',
  presetLast30Days: '30 הימים האחרונים',
  presetThisMonth: 'החודש הזה',
  presetLastMonth: 'החודש שעבר',
  presetThisYear: 'השנה הזו',
  presetLastYear: 'השנה שעברה',
  presetCustom: 'מותאם אישית',
  weekdays: ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']
};

/** English labels. */
export const DEFAULT_LABELS_EN: PickerLabels = {
  gregorianTab: 'Gregorian',
  hebrewTab: 'Hebrew',
  today: 'Today',
  clear: 'Clear',
  confirm: 'OK',
  rangeStart: 'From',
  rangeEnd: 'To',
  pickMonth: 'Pick month',
  pickYear: 'Pick year',
  prevMonth: 'Previous month',
  nextMonth: 'Next month',
  prevYear: 'Previous year',
  nextYear: 'Next year',
  jumpPrevYear: 'Previous year',
  jumpNextYear: 'Next year',
  hebrewPreview: 'Hebrew',
  gregorianPreview: 'Gregorian',
  openPicker: 'Open the calendar',
  popupTitle: 'Calendar',
  pickTime: 'Pick a time',
  hour: 'Hours',
  minute: 'Minutes',
  second: 'Seconds',
  presetToday: 'Today',
  presetYesterday: 'Yesterday',
  presetLast7Days: 'Last 7 days',
  presetLast30Days: 'Last 30 days',
  presetThisMonth: 'This month',
  presetLastMonth: 'Last month',
  presetThisYear: 'This year',
  presetLastYear: 'Last year',
  presetCustom: 'Custom',
  weekdays: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
};

/** Label preset + default locale for a built-in language. */
export function langPreset(lang: Lang): { labels: PickerLabels; locale: string } {
  return lang === 'en'
    ? { labels: { ...DEFAULT_LABELS_EN }, locale: 'en-US' }
    : { labels: { ...DEFAULT_LABELS }, locale: 'he-IL' };
}

/** The library defaults — the single source for both the initial state and reset. */
type Settings = Omit<GlobalConfig, 'labels'>;
function defaultSettings(): Settings {
  return {
    calendar: 'hebrew',
    highlightShabbat: true,
    highlightHolidays: true,
    showParasha: true,
    showTooltips: true,
    outsideDays: true,
    diaspora: false,
    displayCalendar: 'hebrew',
    time: false,
    seconds: false,
    timeFormat: '24',
    timeStyle: 'normal',
    lang: 'he',
    gregorianMonthFormat: 'name',
    hebrewMonthFormat: 'name',
    hebrewMonthNumbering: 'tishrei',
    monthLeadingZero: true,
    rounded: false,
    headerBorder: true,
    primaryColor: '',
    size: 'md',
    compact: false,
    closeOnSelect: true,
    rangeBehavior: 'adjust',
    emitPartial: false,
    singleDayRange: false,
    zIndex: null,
    locale: 'he-IL'
  };
}

interface ConfigState {
  settings: Settings;
  /** Only the labels the app overrode; the rest comes from the language preset. */
  labels: Partial<PickerLabels>;
}

const STATE_KEY = Symbol.for('@simplix-systems/hebrew-date-picker:config');

function state(): ConfigState {
  const g = globalThis as unknown as Record<symbol, ConfigState | undefined>;
  return (g[STATE_KEY] ??= { settings: defaultSettings(), labels: {} });
}

export const isHebrewLocale = (locale: string): boolean => /^(he|iw)\b/i.test(locale);

/**
 * Merge partial settings into the global config. Call once at app startup.
 *
 * @example
 * import { setGlobalConfig } from '@simplix-systems/hebrew-date-picker';
 * setGlobalConfig({ calendar: 'hebrew', showParasha: false });
 */
export function setGlobalConfig(
  partial: Partial<Omit<GlobalConfig, 'labels'>> & {
    labels?: Partial<PickerLabels>;
  }
): GlobalConfig {
  const { labels, ...settings } = partial;
  const s = state();
  if (labels) s.labels = { ...s.labels, ...labels };
  Object.assign(s.settings, settings);
  return getGlobalConfig();
}

/** Read a snapshot of the current global config. */
export function getGlobalConfig(): GlobalConfig {
  const { settings, labels } = state();
  const preset = settings.lang === 'en' ? DEFAULT_LABELS_EN : DEFAULT_LABELS;
  return { ...defaultSettings(), ...settings, labels: { ...preset, ...labels } };
}

/** Reset everything back to library defaults (mainly for tests). */
export function resetGlobalConfig(): void {
  const s = state();
  s.settings = defaultSettings();
  s.labels = {};
}

// ===== Language resolution =====

/** The nearest usable [lang] above `el` (crossing shadow roots), then <html lang>. */
function pageLang(el?: Element | null): string {
  let node: Element | null = el ?? null;
  while (node) {
    const l = node.getAttribute('lang');
    if (l && l !== 'auto') return l;
    node = node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null;
  }
  return (typeof document !== 'undefined' && document.documentElement.lang) || '';
}

/** Resolve a `lang` option to a concrete UI language. 'auto' follows the page:
 * Hebrew when the page is Hebrew or states no language, otherwise English. */
export function resolveLang(lang: LangOption, el?: Element | null): Lang {
  if (lang !== 'auto') return lang;
  const l = pageLang(el);
  return !l || isHebrewLocale(l) ? 'he' : 'en';
}

/** Labels for a UI language: preset ← global overrides ← instance overrides.
 * Global overrides are written in the app's global language, so an instance in
 * the OTHER language doesn't inherit them. */
export function resolveLabels(lang: Lang, own?: Partial<PickerLabels>): PickerLabels {
  const { settings, labels } = state();
  const inherits = settings.lang === 'auto' || settings.lang === lang;
  return { ...langPreset(lang).labels, ...(inherits ? labels : {}), ...own };
}

/** Locale for month names and previews in a UI language. */
export function resolveLocale(lang: Lang, own?: string): string {
  if (own) return own;
  const { locale, lang: globalLang } = state().settings;
  if (lang === 'en') return isHebrewLocale(locale) ? 'en-US' : locale;
  // A non-Hebrew locale in a Hebrew UI only if the app itself combined the two.
  return isHebrewLocale(locale) || globalLang === 'he' ? locale : 'he-IL';
}

/** Call `onChange` whenever any `lang` attribute in the page changes. */
export function watchPageLang(onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return () => {};
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'], subtree: true });
  return () => mo.disconnect();
}
