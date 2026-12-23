// shared/bind.ts - What every framework wrapper has in common: the value type,
// and the one list of options that pass straight through to the core. A new core
// option is added HERE (and declared as a prop / input in each wrapper).
import type { PickerOptions, PickerResult, ISODate } from '../core/types';

export type WrapperValue = ISODate | { start: ISODate; end: ISODate } | null;

/** Options whose change rebuilds the picker (`disabled` and the value don't). */
export const OPTION_KEYS = [
  'calendar', 'mode', 'precision', 'min', 'max',
  'highlightShabbat', 'highlightHolidays', 'showParasha', 'showTooltips', 'outsideDays', 'diaspora',
  'displayCalendar', 'openOnInputClick', 'iconOnly', 'allowInput',
  'time', 'seconds', 'timeFormat', 'timeStyle',
  'lang', 'locale', 'rounded', 'headerBorder', 'primaryColor', 'theme', 'size', 'compact',
  'closeOnSelect', 'presets', 'labels'
] as const satisfies ReadonlyArray<keyof PickerOptions>;

export type WrapperOptions = Pick<PickerOptions, (typeof OPTION_KEYS)[number]>;

/** The pass-through options of a wrapper's props. */
export function pickOptions(props: WrapperOptions): WrapperOptions {
  return Object.fromEntries(OPTION_KEYS.map((k) => [k, props[k]])) as WrapperOptions;
}

/** The value a wrapper reports for a picker result. */
export function resultValue(r: PickerResult): WrapperValue {
  return 'iso' in r ? r.iso : { start: r.start, end: r.end };
}
