// hebrew-datepicker — framework-agnostic core entry point.
export { DatePicker } from './picker';
export { DateInput, formatValue } from './date-input';
export type { DateInputOptions, DateInputElements, FormatOptions } from './date-input';
export { CalendarView } from './calendar-view';
export {
  setGlobalConfig,
  getGlobalConfig,
  resetGlobalConfig,
  DEFAULT_LABELS,
  DEFAULT_LABELS_EN,
  langPreset,
  resolveLang,
  resolveLocale
} from './config';

// Calendar engine (handy for building custom UIs)
export {
  gregToHebParts,
  hebToGreg,
  getMonthsForYear,
  buildYear,
  isLeapYear,
  sameHebMonthInYear,
  hebDayGematria,
  hebYearGematria,
  hebYearGematriaFull,
  hebFullString,
  hebMonthName,
  hebMonthYearLabel
} from './hebrew';

export {
  getHoliday,
  getRoshChodesh,
  getParasha,
  getDayEvents
} from './jewish-events';

export {
  parseISO,
  toISO,
  gregMonthNames,
  compareISO,
  splitDateTime,
  MIN_DATE,
  MIN_ISO
} from './dates';

export type {
  CalendarType,
  SelectionMode,
  Precision,
  Lang,
  LangOption,
  Theme,
  TimeFormat,
  TimeStyle,
  PickerSize,
  ISODate,
  HebrewParts,
  HebrewMonth,
  JewishEvent,
  JewishEventType,
  SingleResult,
  RangeResult,
  PickerResult,
  RangePreset,
  PickerLabels,
  PickerOptions,
  CloseReason,
  GlobalConfig
} from './types';
