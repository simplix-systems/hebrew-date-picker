// types.ts - Public type definitions for hebrew-datepicker

/** Which calendar tab is shown first / used as the default. */
export type CalendarType = 'gregorian' | 'hebrew';

/** Single date or a start–end range. */
export type SelectionMode = 'single' | 'range';

/** The precision the user is allowed to pick. */
export type Precision = 'day' | 'month' | 'year';

/** 12-hour or 24-hour clock for the time picker. */
export type TimeFormat = '12' | '24';

/**
 * Time-picker presentation:
 * - 'native'   — the device/OS time picker (`<input type="time">`)
 * - 'dropdown' — hour/minute select menus  (alias: 'normal')
 * - 'stepper'  — up/down steppers
 * - 'clock'    — Material-style analog clock dial  (alias: 'mobile')
 */
export type TimeStyle = 'native' | 'dropdown' | 'stepper' | 'clock' | 'normal' | 'mobile';

/** Overall picker size. */
export type PickerSize = 'sm' | 'md' | 'lg';

/** Built-in UI language (selects the label preset + default locale). */
export type Lang = 'he' | 'en';

/** A `lang` option value: a fixed language, or 'auto' to follow the page
 * (nearest `[lang]`, then `<html lang>`, else Hebrew). */
export type LangOption = Lang | 'auto';

/** Color theme: 'light' (default), 'dark', or 'auto' (follow the OS/browser). */
export type Theme = 'light' | 'dark' | 'auto';

/** A date encoded as a local "YYYY-MM-DD" ISO string (no timezone). */
export type ISODate = string;

/** A date given to a picker. A `Date` stands for the day it shows in local time. */
export type DateValue = ISODate | Date;

/** A value given to a picker. */
export type PickerValue = DateValue | { start: DateValue; end: DateValue } | null;

/** A value reported by a wrapper: always ISO strings, `null` when empty. */
export type ISOValue = ISODate | { start: ISODate; end: ISODate } | null;

/**
 * What a click does once a range is complete:
 * - 'adjust'  — in the start calendar it moves the start, in the end calendar the end
 * - 'restart' — it starts a new range, and the next click completes it
 */
export type RangeBehavior = 'adjust' | 'restart';

/**
 * How the calendar writes a month:
 * - 'name'        — February, אייר
 * - 'number'      — 02
 * - 'number-name' — 02 Feb, 08 אייר (Gregorian names are cut to three letters)
 */
export type MonthFormat = 'name' | 'number' | 'number-name';

/** Which Hebrew month is number 1. From Tishrei, the months after Adar are one
 * higher in a leap year (Nisan is 07 or 08); from Nisan they never move. */
export type HebrewMonthNumbering = 'tishrei' | 'nisan';

/** Parts of a Hebrew date. `month` is its identifier, e.g. "Tishri", "Adar I". */
export interface HebrewParts {
  year: number;
  /** Month identifier: "Tishri", "Heshvan", "Kislev", "Tevet", "Shevat", "Adar" (or
   * "Adar I" / "Adar II"), "Nisan", "Iyar", "Sivan", "Tamuz", "Av", "Elul". */
  month: string;
  day: number;
}

/** A Hebrew month descriptor for a specific Hebrew year. */
export interface HebrewMonth {
  /** Month identifier, e.g. "Tishri". */
  num: string;
  /** Localized long name, e.g. "תשרי". */
  name: string;
  /** Gregorian Date of day 1 of this month. */
  firstGreg: Date;
  /** Number of days in this Hebrew month (29 or 30). */
  days: number;
}

export type JewishEventType =
  | 'yomtov'
  | 'cholhamoed'
  | 'fast'
  | 'minor'
  | 'chanukah'
  | 'roshchodesh'
  | 'shabbat';

export interface JewishEvent {
  name: string;
  type: JewishEventType;
}

/** The value emitted on selection. */
export interface SingleResult {
  /** Selected date as ISO "YYYY-MM-DD", or '' when cleared. */
  iso: ISODate;
  /** Which calendar tab was active when the date was committed. */
  type: CalendarType;
}

export interface RangeResult {
  start: ISODate;
  end: ISODate;
  type: CalendarType;
}

export type PickerResult = SingleResult | RangeResult;

/** A quick-range preset shown in the range-mode sidebar (`presets` option). */
export interface RangePreset {
  /** Visible label of the preset item. */
  label: string;
  /**
   * The range this preset applies. Either a static {start, end} pair, or a
   * function of the ACTIVE calendar tab — so "this year" can mean the Hebrew
   * year on the Hebrew tab and the civil year on the Gregorian tab.
   */
  range:
    | { start: ISODate; end: ISODate }
    | ((calendar: CalendarType) => { start: ISODate; end: ISODate });
}

/** Labels — every visible string can be overridden. */
export interface PickerLabels {
  gregorianTab: string;
  hebrewTab: string;
  today: string;
  clear: string;
  confirm: string;
  rangeStart: string;
  rangeEnd: string;
  pickMonth: string;
  pickYear: string;
  prevMonth: string;
  nextMonth: string;
  prevYear: string;
  nextYear: string;
  /** Tooltip for the “jump a whole year back” button in the day grid. */
  jumpPrevYear: string;
  /** Tooltip for the “jump a whole year forward” button in the day grid. */
  jumpNextYear: string;
  hebrewPreview: string;
  gregorianPreview: string;
  /** Accessible name of the button that opens the picker (input layer). */
  openPicker: string;
  /** Accessible name of the popup itself. */
  popupTitle: string;
  /** The button that scrolls a short popup to its time control. */
  pickTime: string;
  /** Names of the time controls (accessible names; the unit beside the clock's stepper). */
  hour: string;
  minute: string;
  second: string;
  /** Quick-range preset labels (range-mode sidebar, `presets` option). */
  presetToday: string;
  presetYesterday: string;
  presetLast7Days: string;
  presetLast30Days: string;
  presetThisMonth: string;
  presetLastMonth: string;
  presetThisYear: string;
  presetLastYear: string;
  presetCustom: string;
  weekdays: string[]; // length 7, Sunday-first
}

/** Options that configure a single picker instance. */
export interface PickerOptions {
  /** Default / primary calendar. Default: 'hebrew'. */
  calendar?: CalendarType;
  /** Single date or range. Default: 'single'. */
  mode?: SelectionMode;
  /** 'day' (default), 'month' to pick whole months only, or 'year' to pick whole years only. */
  precision?: Precision;
  /** Render inline into the host element instead of as a popup. */
  inline?: boolean;
  /** Initial value(s). ISO string or `Date`, or {start,end} of them for range mode. */
  value?: PickerValue;
  /** Earliest selectable date (ISO). Day-level: a time part is ignored. */
  min?: ISODate | null;
  /** Latest selectable date (ISO). Day-level: a time part is ignored. */
  max?: ISODate | null;
  /**
   * Days that can't be picked: ISO dates and / or { start, end } spans. A range may
   * still pass over them — only its two ends have to be free.
   */
  disabledDates?: Array<ISODate | { start: ISODate; end: ISODate }>;
  /**
   * Whether a day can't be picked, e.g. `(iso) => parseISO(iso).getDay() === 6`.
   * At month / year precision it is asked about the first day of the month / year.
   */
  isDateDisabled?: (iso: ISODate) => boolean;
  /** Show the value but don't let the user change it. Default false. */
  disabled?: boolean;
  /**
   * Like `disabled`, but the field can still be focused, read and copied from, and
   * an inline calendar can still be browsed. Default false.
   */
  readonly?: boolean;
  /** Highlight Saturdays (Shabbat). Default: from global config. */
  highlightShabbat?: boolean;
  /** Mark Jewish holidays (religious only — never State holidays). Default: from global config. */
  highlightHolidays?: boolean;
  /** Show the weekly Torah portion (Parashat HaShavua) on Shabbat. Default: from global config. */
  showParasha?: boolean;
  /**
   * Show the leading/trailing days of the previous and next month (greyed, but
   * still selectable). Default true. When off, those cells are blank. Either way
   * the grid shows only the rows it needs (5, or 6 for months that overflow).
   */
  outsideDays?: boolean;
  /**
   * Use the Diaspora (chutz la'aretz) custom: second-day Yom Tov and the
   * Diaspora Parashat HaShavua schedule. Default: false (Eretz Yisrael).
   */
  diaspora?: boolean;
  /** Show keyboard-shortcut tooltips on nav controls. Default: true. */
  showTooltips?: boolean;
  /**
   * Which calendar to show in the input field after selection (popup/component
   * input modes). 'hebrew' (default) shows the Hebrew date, 'gregorian' the
   * civil date of the same day.
   */
  displayCalendar?: CalendarType;
  /** Enable a time picker. When on, committed values are 'YYYY-MM-DDTHH:mm'. */
  time?: boolean;
  /** Also pick seconds (committed values become 'YYYY-MM-DDTHH:mm:ss'). Requires `time`. */
  seconds?: boolean;
  /** 12- or 24-hour clock for the time picker. Default '24'. */
  timeFormat?: TimeFormat;
  /** Time picker style: 'normal' (dropdowns) or 'mobile' (analog clock). Default 'normal'. */
  timeStyle?: TimeStyle;
  /**
   * UI language: 'he' (default), 'en', or 'auto' to follow the page's language
   * (also when it changes at runtime). Selects labels, direction and the default
   * locale; `labels` / `locale` still override.
   */
  lang?: LangOption;
  /** BCP-47 locale for month names + previews. Default: from `lang` / global config. */
  locale?: string;
  /** How the Gregorian months are written in the calendar. Default 'name'. */
  gregorianMonthFormat?: MonthFormat;
  /** How the Hebrew months are written in the calendar. Default 'name'. */
  hebrewMonthFormat?: MonthFormat;
  /** Which month `hebrewMonthFormat` counts from. Default 'tishrei'. */
  hebrewMonthNumbering?: HebrewMonthNumbering;
  /** Month numbers below 10 with a leading zero: 02 / 02 Feb (true) or 2 / 2 Feb. Default true. */
  monthLeadingZero?: boolean;
  /** Round (circular) day cells instead of square. Default false. */
  rounded?: boolean;
  /**
   * Draw a border around the header nav arrows and the month/year pills.
   * Default true. Set false for a borderless header (e.g. to blend into a
   * Filament panel) — nothing else about the grid or highlights changes.
   */
  headerBorder?: boolean;
  /** Accent color — used for the confirm button and the selected day. Any CSS color. */
  primaryColor?: string;
  /** Color theme: 'light' (default), 'dark', or 'auto' (follow the OS/browser). */
  theme?: Theme;
  /** Overall size. Default 'md'. */
  size?: PickerSize;
  /** Compact / minimal layout: hides the secondary date, subtitle and preview. */
  compact?: boolean;
  /** Close the popup when a day is picked. Default true (ignored when `time` is on — then the OK button confirms). */
  closeOnSelect?: boolean;
  /**
   * Range mode only: show a quick-range sidebar (today, yesterday, last 7 days,
   * this month, this year, …). `true` shows the built-in presets — which follow
   * the ACTIVE calendar tab, so "this year" is the Hebrew year on the Hebrew
   * tab and the civil year on the Gregorian tab. Pass an array to fully
   * customize the items. Default false.
   */
  presets?: boolean | RangePreset[];
  /** Range mode: what a click does once the range is complete. Default 'adjust'. */
  rangeBehavior?: RangeBehavior;
  /**
   * Range mode: also report a range that has only one end so far, as
   * `{ start, end: '' }`. Default false — a range is reported when it is complete;
   * use `onRangeStart` to know about the first click.
   */
  emitPartial?: boolean;
  /**
   * Range mode, `rangeBehavior: 'adjust'`: close the popup after a click that moved
   * one end of a complete range. Default: the same as `closeOnSelect`.
   */
  closeOnAdjust?: boolean;
  /**
   * Range mode: closing the popup (or pressing OK) after picking only one day takes
   * that day as both ends. Default false — the unfinished range is dropped. Esc
   * always drops it.
   */
  singleDayRange?: boolean;
  /** Input-field layer only (DateInput / wrappers): does clicking the input open the
   * picker? Honored for a Gregorian display (Hebrew always opens). When off, the
   * calendar icon (or ↓ in the field) opens it. Default true. */
  openOnInputClick?: boolean;
  /**
   * Input-field layer only: render just a calendar-icon button instead of a text
   * field — for places that only need a trigger, not a visible/typed value.
   * Default false.
   */
  iconOnly?: boolean;
  /**
   * Input-field layer only: allow free date typing in the field. Only takes
   * effect for a Gregorian display in single day mode (Hebrew/range/month/year
   * are never typeable). Default true. When on, clicking the field opens the
   * picker with the caret ready AND positions the calendar so the field stays
   * visible (scroll to see the rest of the calendar).
   * When off, the field is click-to-open only.
   */
  allowInput?: boolean;
  /**
   * Popup only (advanced, set automatically by the input layer): prefer opening
   * below the anchor so a typeable input stays in view above the calendar.
   * Default false.
   */
  keepAnchorVisible?: boolean;
  /**
   * Popup only (advanced, set automatically by the input layer): focus the
   * calendar grid on open (for keyboard navigation). Set false to keep focus on
   * the anchor — e.g. a typeable input whose caret must stay put. Default true.
   */
  autoFocus?: boolean;
  /**
   * Popup only: element (or a selector of one) the panel is appended to. Default:
   * the modal dialog around the anchor when there is one, otherwise `document.body`.
   */
  appendTo?: HTMLElement | string | null;
  /** Popup only: its z-index. Default 9999, or the `--hdp-z-index` CSS variable. */
  zIndex?: number | null;
  /** Override any visible label. */
  labels?: Partial<PickerLabels>;
  /** Called whenever a value is committed. */
  onSelect?: (result: PickerResult) => void;
  /** Range mode: called when the first day of a new range is picked. */
  onRangeStart?: (start: ISODate) => void;
  /** Called when the user empties the value (after `onSelect`). */
  onClear?: () => void;
  /** Called when the popup opens (popup mode only). */
  onOpen?: () => void;
  /** Called when the popup closes (popup mode only), with what closed it. */
  onClose?: (reason: CloseReason) => void;
}

/** The input field's own attributes (DateInput / wrappers in field mode). */
export interface FieldOptions {
  /** Placeholder shown when empty. */
  placeholder?: string;
  /** `name` of the field. A form submits the text as shown, not the ISO value. */
  name?: string;
  /** `id` of the field, for `<label for>`. */
  id?: string;
  /** `autocomplete` of the field. Default 'off'. */
  autocomplete?: string;
  /** Whether a form needs a value. */
  required?: boolean;
  /** Any other attribute of the field, e.g. `{ 'aria-describedby': 'hint' }`. */
  inputAttrs?: Record<string, string | number | boolean | null | undefined>;
}

/** Options that `update()` changes in place, without closing an open popup. */
export type LiveOptions = FieldOptions &
  Pick<
    PickerOptions,
    'disabled' | 'readonly' | 'presets' | 'disabledDates' | 'isDateDisabled' | 'appendTo' | 'zIndex'
  >;

/** What closed a popup: a pick / OK / Clear, Esc, Tab past the last control,
 * focus or a click elsewhere, or a programmatic `close()`. */
export type CloseReason = 'select' | 'escape' | 'tab' | 'outside' | 'api';

/** Global defaults applied to every picker unless overridden per-instance. */
export interface GlobalConfig {
  calendar: CalendarType;
  highlightShabbat: boolean;
  highlightHolidays: boolean;
  showParasha: boolean;
  showTooltips: boolean;
  /** Show previous/next month days in the grid (greyed, selectable). Default true. */
  outsideDays: boolean;
  /** Diaspora custom (2-day Yom Tov + Diaspora parashot). Default false. */
  diaspora: boolean;
  /** Calendar shown in the input after selection. Default 'hebrew'. */
  displayCalendar: CalendarType;
  /** Enable time picking by default. Default false. */
  time: boolean;
  /** Pick seconds by default. Default false. */
  seconds: boolean;
  /** Default clock. Default '24'. */
  timeFormat: TimeFormat;
  /** Default time picker style. Default 'normal'. */
  timeStyle: TimeStyle;
  /** UI language ('auto' follows the page). Default 'he'. */
  lang: LangOption;
  /** How the Gregorian months are written. Default 'name'. */
  gregorianMonthFormat: MonthFormat;
  /** How the Hebrew months are written. Default 'name'. */
  hebrewMonthFormat: MonthFormat;
  /** Which month the Hebrew month numbers count from. Default 'tishrei'. */
  hebrewMonthNumbering: HebrewMonthNumbering;
  /** Month numbers below 10 with a leading zero. Default true. */
  monthLeadingZero: boolean;
  /** Round (circular) day cells by default. Default false. */
  rounded: boolean;
  /** Draw a border around the header nav/pills by default. Default true. */
  headerBorder: boolean;
  /** Default accent color (empty = library default). */
  primaryColor: string;
  /** Default size. Default 'md'. */
  size: PickerSize;
  /** Default compact layout. Default false. */
  compact: boolean;
  /** Close popup on pick. Default true. */
  closeOnSelect: boolean;
  /** Range mode: what a click does once the range is complete. Default 'adjust'. */
  rangeBehavior: RangeBehavior;
  /** Range mode: report half a range too. Default false. */
  emitPartial: boolean;
  /** Range mode: one picked day counts as a whole range. Default false. */
  singleDayRange: boolean;
  /** z-index of the popups. Default: 9999 / the `--hdp-z-index` CSS variable. */
  zIndex: number | null;
  /** BCP-47 locale used for Gregorian month names + previews. Default 'he-IL'. */
  locale: string;
  labels: PickerLabels;
}
