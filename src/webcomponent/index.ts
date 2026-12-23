// Web Component wrapper — <hebrew-date-picker>. No framework required.
//
//   import '@simplix-systems/hebrew-date-picker/webcomponent';
//   import '@simplix-systems/hebrew-date-picker/style.css';
//   <hebrew-date-picker calendar="hebrew" show-parasha></hebrew-date-picker>
//
// Renders into light DOM so the global stylesheet applies. Listen for the
// `change` event; read/write the `.value` property for ranges/objects.
//
// Renders the calendar in place by default. `inline="false"` — or an attribute
// that only makes sense on a field, `icon-only` / `allow-input` — renders the
// input field that opens it instead.
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { resultValue, type WrapperOptions, type WrapperValue } from '../shared/bind';
import type {
  PickerResult,
  CalendarType,
  SelectionMode,
  Precision,
  PickerLabels,
  TimeFormat,
  TimeStyle,
  PickerSize,
  LangOption,
  Theme
} from '../core/types';

const BOOL_ATTRS = [
  'inline',
  'disabled',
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
  'compact',
  'close-on-select',
  'presets',
  'icon-only',
  'allow-input',
  'open-on-input-click'
];
const OBSERVED = [
  'calendar', 'display-calendar', 'mode', 'precision', 'value', 'min', 'max', 'time-format', 'time-style',
  'lang', 'locale', 'theme', 'primary-color', 'size', 'placeholder',
  ...BOOL_ATTRS
];

// On a server there is no HTMLElement; importing this file must still work there.
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

/** A `value` attribute: an ISO date, or JSON {"start":…,"end":…} for a range. */
function parseValue(attr: string | null): WrapperValue {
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
  private _value: WrapperValue = null;
  private _labels: Partial<PickerLabels> | undefined;

  connectedCallback(): void {
    if (this._value == null) this._value = parseValue(this.getAttribute('value'));
    this.render();
  }

  disconnectedCallback(): void {
    this.view?.destroy();
    this.view = null;
  }

  attributeChangedCallback(name: string, _old: string | null, val: string | null): void {
    if (name === 'value') this.value = parseValue(val);
    else if (name === 'disabled' && this.view) this.view.setDisabled(this.boolAttr('disabled') ?? false);
    else if (this.view) this.render();
  }

  /** Current value (string ISO, or {start,end} for range mode). */
  get value(): WrapperValue {
    return this._value;
  }
  set value(v: WrapperValue) {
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

  private boolAttr(name: string): boolean | undefined {
    if (!this.hasAttribute(name)) return undefined;
    const v = this.getAttribute(name);
    return v !== 'false' && v !== '0';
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
      theme: (this.getAttribute('theme') as Theme) || undefined,
      rounded: this.boolAttr('rounded'),
      headerBorder: this.boolAttr('header-border'),
      primaryColor: this.getAttribute('primary-color') || undefined,
      size: (this.getAttribute('size') as PickerSize) || undefined,
      compact: this.boolAttr('compact'),
      closeOnSelect: this.boolAttr('close-on-select'),
      presets: this.boolAttr('presets'),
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
      disabled: this.boolAttr('disabled'),
      value: this._value,
      onSelect: (r: PickerResult) => {
        this._value = resultValue(r);
        this.dispatchEvent(new CustomEvent<PickerResult>('change', { detail: r, bubbles: true, composed: true }));
      }
    };
    const asField = !(this.boolAttr('inline') ?? !(options.iconOnly || this.hasAttribute('allow-input')));
    this.view = asField
      ? new DateInput({ ...options, placeholder: this.getAttribute('placeholder') ?? '' }).mount(this)
      : new DatePicker(options).mount(this);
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
