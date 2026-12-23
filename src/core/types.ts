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
  /** Initial value(s). ISO string, or {start,end} for range mode. */
  value?: ISODate | { start: ISODate; end: ISODate } | null;
  /** Earliest selectable date (ISO). Day-level: a time part is ignored. */
  min?: ISODate | null;
  /** Latest selectable date (ISO). Day-level: a time part is ignored. */
  max?: ISODate | null;
  /** Show the value but don't let the user change it. Default false. */
  disabled?: boolean;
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
   * Popup only (advanced): element the panel is appended to. Default: the modal
   * dialog around the anchor when there is one, otherwise `document.body`.
   */
  appendTo?: HTMLElement | null;
  /** Override any visible label. */
  labels?: Partial<PickerLabels>;
  /** Called whenever a value is committed. */
  onSelect?: (result: PickerResult) => void;
  /** Called when the popup closes (popup mode only), with what closed it. */
  onClose?: (reason: CloseReason) => void;
}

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
  /** BCP-47 locale used for Gregorian month names + previews. Default 'he-IL'. */
  locale: string;
  labels: PickerLabels;
}
