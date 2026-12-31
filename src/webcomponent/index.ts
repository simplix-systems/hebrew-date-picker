// Web Component wrapper — <hebrew-date-picker>. No framework required.
//
//   import '@simplix-systems/hebrew-date-picker/webcomponent';
//   import '@simplix-systems/hebrew-date-picker/style.css';
//   <hebrew-date-picker calendar="hebrew" show-parasha></hebrew-date-picker>
//
// Renders into light DOM so the global stylesheet applies. Listen for the
// `change` event (also: `range-start`, `clear`, `open`, `close`); read/write the
// `.value` property for ranges/objects. Options that aren't text are properties:
// `labels`, `presets`, `disabledDates`, `isDateDisabled`, `inputAttrs`, `appendTo`.
//
// Renders the calendar in place by default. `inline="false"` — or an attribute
// that only makes sense on a field, `icon-only` / `allow-input` — renders the
// input field that opens it instead.
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { resultValue, type WrapperOptions } from '../shared/bind';
import type {
  PickerOptions,
  PickerResult,
  PickerValue,
  LiveOptions,
  RangeBehavior,
  CalendarType,
  SelectionMode,
  Precision,
  PickerLabels,
  TimeFormat,
  TimeStyle,
  PickerSize,
  MonthFormat,
  HebrewMonthNumbering,
  LangOption,
  Theme
} from '../core/types';

const BOOL_ATTRS = [
  'inline',
  'disabled',
  'readonly',
  'required',
  'emit-partial',
  'close-on-adjust',
  'single-day-range',
  'highlight-shabbat',
  'highlight-holidays',
  'show-parasha',
  'outside-days',
  'show-tooltips',
  'diaspora',
  'time',
  'seconds',
  'rounded',
  'header-border',
  'month-leading-zero',
  'compact',
  'close-on-select',
  'presets',
  'icon-only',
  'allow-input',
  'open-on-input-click'
];
const OBSERVED = [
  'calendar', 'display-calendar', 'mode', 'precision', 'value', 'min', 'max', 'time-format', 'time-style',
  'lang', 'locale', 'theme', 'primary-color', 'size', 'placeholder', 'name', 'input-id', 'autocomplete',
  'gregorian-month-format', 'hebrew-month-format', 'hebrew-month-numbering',
  'aria-label', 'range-behavior', 'disabled-dates', 'append-to', 'z-index',
  ...BOOL_ATTRS
];

/** Attributes whose change updates the picker in place; the others rebuild it. */
const LIVE_ATTRS = [
  'disabled', 'readonly', 'required', 'placeholder', 'name', 'input-id', 'autocomplete', 'aria-label',
  'presets', 'disabled-dates', 'append-to', 'z-index'
];

// On a server there is no HTMLElement; importing this file must still work there.
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

/** A `value` attribute: an ISO date, or JSON {"start":…,"end":…} for a range. */
function parseValue(attr: string | null): PickerValue {
  if (!attr || !attr.trim().startsWith('{')) return attr;
  try {
    return JSON.parse(attr);
  } catch {
    return null;
  }
}

export class HebrewDatePickerElement extends Base {
  static get observedAttributes(): string[] {
    return OBSERVED;
  }

  private view: DatePicker | DateInput | null = null;
  private _value: PickerValue = null;
  /** The value was set or picked: the `value` attribute no longer says what it is. */
  private _valueSet = false;
  private _labels: Partial<PickerLabels> | undefined;
  /** Options set as properties; they win over the attributes. */
  private _live: LiveOptions = {};

  connectedCallback(): void {
    // A value that was cleared stays cleared when the element is moved in the page.
    if (!this._valueSet) this._value = parseValue(this.getAttribute('value'));
    this.render();
  }

  disconnectedCallback(): void {
    this.view?.destroy();
    this.view = null;
  }

  attributeChangedCallback(name: string, _old: string | null, val: string | null): void {
    if (name === 'value') this.value = parseValue(val);
    else if (!this.view) return;
    else if (LIVE_ATTRS.includes(name)) this.view.update(this.live());
    else this.render();
  }

  /** Current value: an ISO string, {start,end} in range mode, or null. */
  get value(): PickerValue {
    return this._value;
  }
  set value(v: PickerValue) {
    this._valueSet = true;
    this._value = v;
    this.view?.setValue(v ?? null);
  }

  /** Override visible labels (property only — objects can't be attributes). */
  set labels(l: Partial<PickerLabels> | undefined) {
    this._labels = l;
    if (this.view) this.render();
  }
  get labels(): Partial<PickerLabels> | undefined {
    return this._labels;
  }

  get presets(): PickerOptions['presets'] {
    return this.live().presets;
  }
  set presets(v: PickerOptions['presets']) {
    this.setLive({ presets: v });
  }
  get disabledDates(): PickerOptions['disabledDates'] {
    return this.live().disabledDates;
  }
  set disabledDates(v: PickerOptions['disabledDates']) {
    this.setLive({ disabledDates: v });
  }
  get isDateDisabled(): PickerOptions['isDateDisabled'] {
    return this._live.isDateDisabled;
  }
  set isDateDisabled(v: PickerOptions['isDateDisabled']) {
    this.setLive({ isDateDisabled: v });
  }
  get inputAttrs(): LiveOptions['inputAttrs'] {
    return this._live.inputAttrs;
  }
  set inputAttrs(v: LiveOptions['inputAttrs']) {
    this.setLive({ inputAttrs: v });
  }
  get appendTo(): PickerOptions['appendTo'] {
    return this.live().appendTo;
  }
  set appendTo(v: PickerOptions['appendTo']) {
    this.setLive({ appendTo: v });
  }

  private setLive(options: LiveOptions): void {
    Object.assign(this._live, options);
    this.view?.update(this.live());
  }

  private boolAttr(name: string): boolean | undefined {
    if (!this.hasAttribute(name)) return undefined;
    const v = this.getAttribute(name);
    return v !== 'false' && v !== '0';
  }

  /** Options that change in place (see LIVE_ATTRS). */
  private live(): LiveOptions {
    const text = (name: string): string | undefined => this.getAttribute(name) ?? undefined;
    const label = text('aria-label');
    return {
      disabled: this.boolAttr('disabled'),
      readonly: this.boolAttr('readonly'),
      required: this.boolAttr('required'),
      placeholder: text('placeholder') ?? '',
      name: text('name'),
      id: text('input-id'),
      autocomplete: text('autocomplete'),
      presets: this.boolAttr('presets'),
      disabledDates: text('disabled-dates')?.split(/[\s,]+/).filter(Boolean),
      appendTo: text('append-to'),
      zIndex: this.hasAttribute('z-index') ? Number(text('z-index')) : undefined,
      ...this._live,
      inputAttrs: { ...(label && { 'aria-label': label }), ...this._live.inputAttrs }
    };
  }

  private options(): WrapperOptions {
    return {
      calendar: (this.getAttribute('calendar') as CalendarType) || undefined,
      displayCalendar: (this.getAttribute('display-calendar') as CalendarType) || undefined,
      mode: (this.getAttribute('mode') as SelectionMode) || undefined,
      precision: (this.getAttribute('precision') as Precision) || undefined,
      min: this.getAttribute('min'),
      max: this.getAttribute('max'),
      highlightShabbat: this.boolAttr('highlight-shabbat'),
      highlightHolidays: this.boolAttr('highlight-holidays'),
      showParasha: this.boolAttr('show-parasha'),
      outsideDays: this.boolAttr('outside-days'),
      showTooltips: this.boolAttr('show-tooltips'),
      diaspora: this.boolAttr('diaspora'),
      time: this.boolAttr('time'),
      seconds: this.boolAttr('seconds'),
      timeFormat: (this.getAttribute('time-format') as TimeFormat) || undefined,
      timeStyle: (this.getAttribute('time-style') as TimeStyle) || undefined,
      lang: (this.getAttribute('lang') as LangOption) || undefined,
      locale: this.getAttribute('locale') || undefined,
      gregorianMonthFormat: (this.getAttribute('gregorian-month-format') as MonthFormat) || undefined,
      hebrewMonthFormat: (this.getAttribute('hebrew-month-format') as MonthFormat) || undefined,
      hebrewMonthNumbering: (this.getAttribute('hebrew-month-numbering') as HebrewMonthNumbering) || undefined,
      monthLeadingZero: this.boolAttr('month-leading-zero'),
      theme: (this.getAttribute('theme') as Theme) || undefined,
      rounded: this.boolAttr('rounded'),
      headerBorder: this.boolAttr('header-border'),
      primaryColor: this.getAttribute('primary-color') || undefined,
      size: (this.getAttribute('size') as PickerSize) || undefined,
      compact: this.boolAttr('compact'),
      closeOnSelect: this.boolAttr('close-on-select'),
      rangeBehavior: (this.getAttribute('range-behavior') as RangeBehavior) || undefined,
      emitPartial: this.boolAttr('emit-partial'),
      closeOnAdjust: this.boolAttr('close-on-adjust'),
      singleDayRange: this.boolAttr('single-day-range'),
      iconOnly: this.boolAttr('icon-only'),
      allowInput: this.boolAttr('allow-input'),
      openOnInputClick: this.boolAttr('open-on-input-click'),
      labels: this._labels
    };
  }

  private render(): void {
    this.view?.destroy();
    this.innerHTML = '';
    const options = {
      ...this.options(),
      ...this.live(),
      value: this._value,
      onSelect: (r: PickerResult) => {
        this._valueSet = true;
        this._value = resultValue(r);
        this.dispatchEvent(new CustomEvent<PickerResult>('change', { detail: r, bubbles: true, composed: true }));
      },
      // These don't bubble: a `close` that reached a <dialog> around the picker
      // would look like the dialog closing.
      onRangeStart: (start: string) => this.tell('range-start', start),
      onClear: () => this.tell('clear'),
      onOpen: () => this.tell('open'),
      onClose: (reason: string) => this.tell('close', reason)
    };
    const asField = !(this.boolAttr('inline') ?? !(options.iconOnly || this.hasAttribute('allow-input')));
    this.view = asField
      ? new DateInput(options).mount(this)
      : new DatePicker(options).mount(this);
  }

  private tell(type: string, detail?: string): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
}

/** Register the element (idempotent). Call with a custom tag name if desired. */
export function defineHebrewDatePicker(tag = 'hebrew-date-picker'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) {
    customElements.define(tag, HebrewDatePickerElement);
  }
}

// Auto-register on import (browser only).
defineHebrewDatePicker();

export * from '../core/index';
