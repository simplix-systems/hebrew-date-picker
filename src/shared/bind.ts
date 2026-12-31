// shared/bind.ts - What every framework wrapper has in common: the lists of options
// that pass straight through to the core. A new core option is added HERE (and
// declared as a prop / input in each wrapper).
import type { DateInputOptions } from '../core/date-input';
import type { ISOValue, LiveOptions, PickerOptions } from '../core/types';

export { resultValue } from '../core/value';

/** The value a wrapper reports. (It also takes `Date` objects: `PickerValue`.) */
export type WrapperValue = ISOValue;

/** Options whose change rebuilds the picker. All of them are plain data. */
export const OPTION_KEYS = [
  'calendar', 'mode', 'precision', 'min', 'max',
  'highlightShabbat', 'highlightHolidays', 'showParasha', 'showTooltips', 'outsideDays', 'diaspora',
  'displayCalendar', 'openOnInputClick', 'iconOnly', 'allowInput',
  'time', 'seconds', 'timeFormat', 'timeStyle',
  'lang', 'locale', 'gregorianMonthFormat', 'hebrewMonthFormat', 'hebrewMonthNumbering', 'monthLeadingZero',
  'rounded', 'headerBorder', 'primaryColor', 'theme', 'size', 'compact',
  'closeOnSelect', 'rangeBehavior', 'emitPartial', 'closeOnAdjust', 'singleDayRange', 'labels'
] as const satisfies ReadonlyArray<keyof PickerOptions>;

/** Options that change in place (`update()`), so an open calendar and typed text
 * survive — and so do the ones that hold functions, which can't be compared. */
export const LIVE_KEYS = [
  'disabled', 'readonly', 'presets', 'disabledDates', 'isDateDisabled', 'appendTo', 'zIndex',
  'placeholder', 'name', 'id', 'autocomplete', 'required', 'inputAttrs'
] as const satisfies ReadonlyArray<keyof LiveOptions>;

export type WrapperOptions = Pick<PickerOptions, (typeof OPTION_KEYS)[number]> & LiveOptions;

const pick = <K extends keyof DateInputOptions>(props: Pick<DateInputOptions, K>, keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, props[k]])) as Pick<DateInputOptions, K>;

/** The options of a wrapper's props that need a rebuild. */
export const pickOptions = (props: WrapperOptions) => pick(props, OPTION_KEYS);

/** The options of a wrapper's props that change in place. */
export const pickLive = (props: WrapperOptions): LiveOptions => pick(props, LIVE_KEYS);

/** The `aria-*` attributes among a component's attributes: they describe the field,
 * so they belong on the input and not on the element around it. */
export function ariaAttrs(attrs: object): LiveOptions['inputAttrs'] {
  return Object.fromEntries(Object.entries(attrs).filter(([k]) => k.startsWith('aria-')));
}
