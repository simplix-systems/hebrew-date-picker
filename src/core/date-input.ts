// date-input.ts — the input-field layer: opens the DatePicker as a popup, shows
// the formatted value, and — for a Gregorian day in single mode — lets the user
// type into a masked DD/MM/YYYY[ HH:mm[:ss]] field.
//
//   mount(host)      builds the field (icon + input + clear button) itself; all
//                    framework wrappers use it in "input" mode.
//   attach(elements) drives a field that already exists in the page (the
//                    Filament plugin renders Filament's own input).
import { DatePicker } from './picker';
import { isPickable, snapToPrecision } from './calendar-view';
import { parseISO, makeISO, compareISO, splitDateTime, pad2 } from './dates';
import { hebFullString, hebMonthYearLabel, hebYearGematriaFull, gregToHebParts } from './hebrew';
import { getGlobalConfig, resolveLang, resolveLabels, resolveLocale, watchPageLang } from './config';
import { toISOValue, resultValue } from './value';
import type {
  CalendarType,
  FieldOptions,
  GlobalConfig,
  ISODate,
  ISOValue,
  LiveOptions,
  PickerOptions,
  PickerResult,
  PickerValue,
  Precision
} from './types';

export interface DateInputOptions extends PickerOptions, FieldOptions {}

/** Existing elements for DateInput.attach(). */
export interface DateInputElements {
  /** The box the popup lines up with; clicks inside it never close the popup. */
  anchor: HTMLElement;
  /** The text field (absent in icon-only mode). */
  input?: HTMLInputElement | null;
  /** Click target that toggles the popup (the calendar icon / icon button). */
  trigger?: Element | null;
  /** Clear (×) button; gets the class `is-shown` while there is a value. */
  clear?: HTMLElement | null;
}

const CAL_ICON =
  '<svg class="hdp-cal-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';

/** Counts what the user does — each press of a button or a key — so a field can
 * tell whether the press that closed its popup is still going on. */
let gesture = 0;
let countingGestures = false;
function countGestures(): void {
  if (countingGestures || typeof document === 'undefined') return;
  countingGestures = true;
  const next = (): void => { gesture++; };
  document.addEventListener('mousedown', next, true);
  document.addEventListener('keydown', next, true);
  // What a click sets off by itself (a <label> focuses and clicks its field)
  // comes right after it, and still belongs to it.
  document.addEventListener('click', () => setTimeout(next, 0), true);
}

const NAV_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

// ===== Typed text =====

/** The fields of DD/MM/YYYY HH:mm:ss: digits, allowed values, separator after. */
const FIELDS = [
  { len: 2, min: 1, max: 31, sep: '/' },
  { len: 2, min: 1, max: 12, sep: '/' },
  { len: 4, min: 0, max: 9999, sep: ' ' },
  { len: 2, min: 0, max: 23, sep: ':' },
  { len: 2, min: 0, max: 59, sep: ':' },
  { len: 2, min: 0, max: 59, sep: '' }
];

/**
 * Mask typed text as DD/MM/YYYY, followed by HH:mm[:ss] when `fields` is 5 / 6:
 * separators are added while typing and a complete out-of-range field is clamped.
 * Existing separators keep the digits in their own field, so replacing the day of
 * "10/06/2026" never shifts digits into the month.
 */
export function maskDate(text: string, fields = 3): string {
  const clean = text.replace(/[^\d/.\-:\s]/g, '');
  if (!/\d/.test(clean)) return '';
  const parts = clean.split(/\D+/);
  let out = '';
  for (let i = 0; i < parts.length && i < fields; i++) {
    const { len, min, max, sep } = FIELDS[i];
    let part = parts[i];
    const isLast = i === parts.length - 1;
    if (part.length > len) {
      if (isLast) parts.push(part.slice(len)); // typed on: flows into the next field
      part = part.slice(0, len);
    } else if (part && part.length < len && i === parts.length - 2 && !parts[i + 1]) {
      part = part.padStart(len, '0'); // a separator typed after "1" completes "01"
    }
    if (part.length === len) part = String(Math.min(max, Math.max(min, +part))).padStart(len, '0');
    out += part;
    const more = i < parts.length - 1;
    const autoSep = part.length === len && sep !== ' ';
    if (i < fields - 1 && (more || autoSep)) out += sep;
  }
  return out;
}

const TIME = '(?:[T\\s,]+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?)?';
const DMY = new RegExp(`^(\\d{1,2})[/.\\-](\\d{1,2})[/.\\-](\\d{4})${TIME}$`);

/** Parse "D/M/YYYY[ HH:mm[:ss]]" (also with . or -) or an ISO date / datetime. */
export function parseDateText(text: string): { date: ISODate; time: string } | null {
  const s = text.trim();
  const m = s.match(DMY);
  if (!m) {
    const iso = splitDateTime(s);
    return iso.date ? iso : null;
  }
  const date = makeISO(+m[3], +m[2], +m[1]);
  if (!date || +(m[4] || 0) > 23 || +(m[5] || 0) > 59 || +(m[6] || 0) > 59) return null;
  return { date, time: m[4] ? `${m[4].padStart(2, '0')}:${m[5]}:${m[6] || '00'}` : '' };
}

export interface FormatOptions {
  calendar: CalendarType;
  precision?: Precision;
  /** Append the time part (HH:mm, or HH:mm:ss with `seconds`). */
  time?: boolean;
  seconds?: boolean;
  /** Locale of the Hebrew month names. */
  locale?: string;
}

/** A value as the input field shows it: DD/MM/YYYY or the full Hebrew date, less
 * detail at month / year precision, "start – end" for a range, '' when empty. */
export function formatValue(given: PickerValue | undefined, opt: FormatOptions): string {
  const value = toISOValue(given, !!opt.time);
  if (!value) return '';
  if (typeof value === 'object') {
    return `${formatValue(value.start, opt)} – ${formatValue(value.end, opt)}`;
  }
  const { date, time } = splitDateTime(value);
  const d = parseISO(date);
  if (!d) return '';
  const hebrew = opt.calendar === 'hebrew';
  const year = String(d.getFullYear()).padStart(4, '0');
  if (opt.precision === 'year') return hebrew ? hebYearGematriaFull(gregToHebParts(d).year) : year;
  if (opt.precision === 'month') {
    return hebrew ? hebMonthYearLabel(d, opt.locale) : `${pad2(d.getMonth() + 1)}/${year}`;
  }
  const day = hebrew ? hebFullString(d, opt.locale) : `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${year}`;
  return opt.time && time ? `${day} ${time.slice(0, opt.seconds ? 8 : 5)}` : day;
}

/** Every date in a longer text, e.g. both ends of "10/06/2026 – 20/06/2026". */
function findDates(text: string): Array<{ date: ISODate; time: string }> {
  const one = /(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4})(?:[T ]\d{1,2}:\d{2}(?::\d{2})?)?/g;
  return (text.match(one) || []).map(parseDateText).filter((d): d is { date: ISODate; time: string } => !!d);
}

export class DateInput {
  private opt: DateInputOptions;
  private value: ISOValue;
  private els: DateInputElements | null = null;
  /** The element mount() created (attach() leaves the page's elements alone). */
  private built: HTMLElement | null = null;
  private picker: DatePicker | null = null;
  private disposers: Array<() => void> = [];
  private readonly isRange: boolean;
  private readonly editable: boolean;
  private readonly openByInputClick: boolean;
  private readonly iconOnly: boolean;
  /** Attributes set on the field from the options, to remove them again. */
  private attrs: string[] = [];
  /** The field's classes without the ones from `inputAttrs`. */
  private baseClass = '';
  /** The press that closed the popup by landing outside it (see countGestures). */
  private closedBy = -1;

  constructor(opt: DateInputOptions = {}) {
    this.opt = opt;
    this.value = toISOValue(opt.value, this.setting('time'));
    this.isRange = opt.mode === 'range';
    this.iconOnly = opt.iconOnly === true;
    const gregDisplay = this.setting('displayCalendar') === 'gregorian';
    // Free typing works only for a Gregorian day in single mode, and only when
    // allowInput isn't disabled. Never typeable in icon-only mode (no field).
    this.editable =
      !this.iconOnly &&
      opt.allowInput !== false &&
      gregDisplay &&
      this.precision === 'day' &&
      !this.isRange;
    // openOnInputClick honored only for a Gregorian display (Hebrew always opens).
    this.openByInputClick = !gregDisplay || opt.openOnInputClick !== false;
  }

  /** Build the field inside `host`. */
  mount(host: HTMLElement): this {
    const wrap = document.createElement('span');
    this.built = wrap;
    if (this.iconOnly) {
      // Just a calendar-icon button — no text field, no visible/typed value.
      wrap.className = 'hdp-field hdp-field-icononly';
      wrap.innerHTML = `<button class="hdp-icon-btn" type="button">${CAL_ICON}</button>`;
    } else {
      wrap.className = 'hdp-field';
      wrap.innerHTML =
        CAL_ICON +
        '<input class="hdp-input" type="text" />' +
        '<button class="hdp-clear" type="button" tabindex="-1">×</button>';
    }
    host.appendChild(wrap);
    // The host reports its own `change`; the inner field's native one must not
    // bubble out next to it (Angular's (change), the Web Component's listener).
    this.on(wrap, 'change', (e) => e.stopPropagation());
    return this.attach({
      anchor: wrap,
      input: wrap.querySelector<HTMLInputElement>('.hdp-input'),
      trigger: wrap.querySelector('.hdp-icon-btn, .hdp-cal-icon'),
      clear: wrap.querySelector<HTMLElement>('.hdp-clear')
    });
  }

  /** Drive a field whose elements already exist in the page. */
  attach(els: DateInputElements): this {
    this.els = els;
    countGestures(); // before any popup listens for the press that closes it
    const { input, trigger, clear } = els;

    if (trigger) {
      this.on(trigger, 'click', (e) => {
        e.stopPropagation();
        if (this.picker) this.close();
        else this.openAndFocus();
      });
    }
    if (clear) {
      // Keep focus where it is instead of losing it with the button.
      this.on(clear, 'mousedown', (e) => e.preventDefault());
      this.on(clear, 'click', (e) => {
        e.stopPropagation();
        this.commit(null);
        this.close();
      });
    }
    if (input) this.attachInput(input);
    if ((this.opt.lang ?? getGlobalConfig().lang) === 'auto') {
      // text that is being typed stays as it is
      const typing = (): boolean => this.editable && !!this.els?.input && (this.els.input.getRootNode() as Document).activeElement === this.els.input;
      this.disposers.push(watchPageLang(() => (typing() ? this.refreshNames() : this.refresh())));
    }
    this.baseClass = this.fieldEl()?.getAttribute('class') ?? '';
    this.applyField();
    this.setExpanded(false);
    this.refresh();
    return this;
  }

  private attachInput(input: HTMLInputElement): void {
    input.setAttribute('role', 'combobox'); // the role that may say "expanded"
    // A field without typing isn't `readonly`, so paste works; it has no use for an
    // on-screen keyboard, which would only cover the calendar.
    input.inputMode = this.editable ? 'numeric' : 'none';
    if (this.editable) input.dir = 'ltr'; // DD/MM/YYYY reads L-to-R even in RTL

    if (this.openByInputClick) {
      // Reaching the field with Tab shows the calendar but leaves focus on the
      // field, so the next Tab simply goes on to the next one. A click (which
      // follows its own focus event) also moves focus into the grid.
      // Coming back to the browser window focuses the field again; that is not a
      // reason to open the calendar.
      let away = false;
      this.on(input, 'blur', () => { away = !document.hasFocus(); });
      this.on(input, 'focus', () => {
        if (!away && !this.justClosed()) this.open();
        away = false;
      });
      this.on(input, 'click', () => {
        if (this.justClosed()) return;
        if (this.editable) this.open();
        else this.openAndFocus();
      });
    }
    this.on(input, 'paste', (e) => {
      if (this.opt.readonly) return;
      const pasted = this.parsePasted((e as ClipboardEvent).clipboardData?.getData('text') || '');
      if (!pasted) return; // typeable: goes through the mask; otherwise: blocked below
      e.preventDefault();
      this.commit(pasted);
    });
    if (this.editable) {
      this.on(input, 'input', (e) => this.onType(((e as InputEvent).inputType || '').startsWith('delete')));
      this.on(input, 'blur', () => this.settleText());
      this.on(input, 'keydown', (e) => {
        const key = (e as KeyboardEvent).key;
        if (key === 'Enter') {
          // With the calendar closed and nothing typed, Enter submits the form.
          if (this.picker || input.value !== this.text()) e.preventDefault();
          this.settleText();
          this.close();
        } else if (key === 'ArrowDown') {
          e.preventDefault();
          this.openAndFocus();
        }
      });
    } else {
      // The text is output only: block every way of editing it.
      this.on(input, 'beforeinput', (e) => {
        // "insertLineBreak" is Enter, which submits the form.
        if ((e as InputEvent).inputType !== 'insertLineBreak') e.preventDefault();
      });
      this.on(input, 'input', () => this.refresh());
      this.on(input, 'keydown', (e) => this.onOutputKey(e as KeyboardEvent));
    }
  }

  private on(el: Element, type: string, fn: (e: Event) => void): void {
    el.addEventListener(type, fn);
    this.disposers.push(() => el.removeEventListener(type, fn));
  }

  /** Programmatically set the value (e.g. from a framework model). Echoing back
   * the value it already has leaves the field and an open calendar untouched. */
  setValue(v: PickerValue): void {
    const next = toISOValue(v, this.setting('time'));
    if (JSON.stringify(next) === JSON.stringify(this.value)) return;
    this.value = next;
    this.refresh();
    this.picker?.setValue(next);
  }

  getValue(): ISOValue {
    return this.value;
  }

  /** Enable / disable the field at runtime. */
  setDisabled(disabled: boolean): void {
    this.update({ disabled });
  }

  /** Make the field read-only (or not) at runtime. */
  setReadonly(readonly: boolean): void {
    this.update({ readonly });
  }

  /**
   * Change some options in place, without closing an open popup or losing typed
   * text: the field's own attributes (`placeholder`, `name`, `id`, `required`,
   * `inputAttrs`…) and what `DatePicker.update()` takes. `disabled` / `readonly`
   * do close the popup.
   */
  update(options: LiveOptions): void {
    const { disabled, readonly } = this.opt;
    this.opt = { ...this.opt, ...options };
    this.picker?.update(options);
    this.applyField();
    if (!!disabled !== !!this.opt.disabled || !!readonly !== !!this.opt.readonly) this.refresh();
    else this.refreshNames();
  }

  destroy(): void {
    this.picker?.destroy();
    this.picker = null;
    this.disposers.forEach((d) => d());
    this.disposers = [];
    this.built?.remove();
    this.built = null;
    this.els = null;
  }

  /** Open the calendar popup (focus stays where it is). */
  open(): void {
    if (this.picker || !this.els || this.opt.disabled || this.opt.readonly) return;
    const picker = new DatePicker({
      ...this.opt,
      inline: false,
      value: this.value,
      autoFocus: false,
      // Typeable field: keep the input itself in view.
      keepAnchorVisible: this.editable,
      onOpen: undefined, // called below, once this field knows its popup
      onClose: (reason) => {
        if (reason === 'outside') this.closedBy = gesture;
        this.picker = null;
        this.setExpanded(false);
        this.opt.onClose?.(reason);
      },
      onSelect: (r: PickerResult) => {
        this.value = resultValue(r);
        this.refresh();
        this.opt.onSelect?.(r);
      }
    });
    picker.open(this.els.anchor);
    if (!picker.opened) return;
    this.picker = picker;
    this.setExpanded(true, picker.panelId);
    this.opt.onOpen?.();
  }

  close(): void {
    this.picker?.close();
  }

  // ---- internals ----

  /** A press outside the popup closed it, and is not over yet. On the field's
   * own <label> that press goes on to focus and click the field — which must not
   * open the popup again. */
  private justClosed(): boolean {
    return this.closedBy === gesture;
  }

  private openAndFocus(): void {
    this.open();
    this.picker?.focus();
  }

  /** An option that also has a global default. */
  private setting<K extends keyof GlobalConfig & keyof PickerOptions>(key: K): GlobalConfig[K] {
    return (this.opt[key] as GlobalConfig[K] | undefined) ?? getGlobalConfig()[key];
  }

  private get precision() {
    return this.opt.precision ?? 'day';
  }

  /** Put the field's own options on its element: the input, or the icon button. */
  private applyField(): void {
    const { input, trigger } = this.els ?? {};
    const { disabled, readonly, id, name, required, placeholder, autocomplete = 'off', inputAttrs } = this.opt;
    if (input) {
      input.disabled = !!disabled;
      input.readOnly = !!readonly;
    }
    trigger?.toggleAttribute('disabled', !!(disabled || readonly));
    this.built?.classList.toggle('is-disabled', !!disabled);
    this.built?.classList.toggle('is-readonly', !!readonly);

    const field = this.fieldEl();
    if (!field) return;
    const own = input ? { id, name, required, placeholder, autocomplete } : { id };
    // true / false are words in aria-* attributes; elsewhere they mean present / absent.
    const attrs = Object.entries({ ...own, ...inputAttrs }).filter(
      ([k, v]) => v != null && (v !== false || k.startsWith('aria-'))
    );
    // Only what an earlier call has set is removed, never the page's own attributes.
    const names = attrs.map(([k]) => k);
    this.attrs.filter((k) => !names.includes(k)).forEach((k) => field.removeAttribute(k));
    this.attrs = names;
    attrs.forEach(([k, v]) => field.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : String(v)));
    if (this.baseClass) field.setAttribute('class', `${this.baseClass} ${inputAttrs?.class || ''}`.trim());
  }

  /** The element that stands for the field: the input, or the icon-only button. */
  private fieldEl(): Element | null {
    return this.els?.input ?? (this.iconOnly ? this.els?.trigger : null) ?? null;
  }

  /** Tell assistive technology whether the calendar is open, and which one it is. */
  private setExpanded(open: boolean, panelId = ''): void {
    const el = this.fieldEl();
    if (!el) return;
    el.setAttribute('aria-haspopup', 'dialog');
    el.setAttribute('aria-expanded', String(open));
    if (open) el.setAttribute('aria-controls', panelId);
    else el.removeAttribute('aria-controls');
  }

  /** Keys on a non-typeable field: drive the calendar, never edit the text. */
  private onOutputKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey) return; // copy / paste / browser shortcuts
    if (NAV_KEYS.includes(e.key)) {
      e.preventDefault();
      if (this.picker) this.picker.pressKey(e.key, e.shiftKey);
      else this.openAndFocus();
    } else if (e.key === 'Enter') {
      if (!this.picker) return; // closed: Enter submits the form as usual
      e.preventDefault();
      this.picker.pressKey('Enter');
    } else if (e.key === ' ') {
      e.preventDefault();
      this.openAndFocus();
    } else if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      // a digit or a Hebrew letter may be a year typed into the years view
      if (this.picker && /^[\dא-ת]$/.test(e.key)) this.picker.pressKey(e.key);
    }
  }

  private onType(deleting: boolean): void {
    const input = this.els!.input!;
    // While deleting, leave the text exactly as the user made it — re-adding a
    // separator would make it impossible to erase.
    if (!deleting) {
      const before = input.value;
      const caret = input.selectionStart ?? before.length;
      const fields = this.setting('time') ? (this.setting('seconds') ? 6 : 5) : 3;
      const masked = maskDate(before, fields);
      if (masked !== before) {
        input.value = masked;
        // Keep the caret after the same digit; at the end, step over a new separator.
        let at = masked.length;
        if (/\d/.test(before.slice(caret))) {
          let digits = before.slice(0, caret).replace(/\D/g, '').length;
          for (at = 0; at < masked.length && digits > 0; at++) if (/\d/.test(masked[at])) digits--;
        }
        input.setSelectionRange(at, at);
      }
    }
    this.els!.clear?.classList.toggle('is-shown', !!input.value);
    // Commit as soon as the text is a complete date (blur / Enter also accept
    // unpadded days and an emptied field).
    const complete = /^\d{2}\/\d{2}\/\d{4}( \d{2}:\d{2}(:\d{2})?)?$/.test(input.value);
    const typed = complete ? this.parseOne(input.value) : null;
    this.markInvalid(complete && !typed);
    if (typed) this.commit(typed, false);
  }

  /** The user is done with the text: take it over, or restore the value's text. */
  private settleText(): void {
    const text = this.els!.input!.value;
    if (text === this.text()) return;
    const typed = text.trim() ? this.parseOne(text) : null;
    if (typed || !text.trim()) this.commit(typed);
    else this.refresh();
  }

  /** Text → a value this field accepts (exists, inside [min, max]), or null. */
  private parseOne(text: string): ISODate | null {
    const parsed = parseDateText(text);
    return parsed && this.accept(parsed, typeof this.value === 'string' ? this.value : '');
  }

  private parsePasted(text: string): ISOValue {
    if (!this.isRange) return this.parseOne(text);
    const found = findDates(text);
    if (found.length !== 2) return null; // a single date says nothing about a range
    const now = this.value && typeof this.value === 'object' ? this.value : { start: '', end: '' };
    const [a, b] = [this.accept(found[0], now.start), this.accept(found[1], now.end)];
    if (!a || !b) return null;
    return compareISO(a, b) <= 0 ? { start: a, end: b } : { start: b, end: a };
  }

  private accept(parsed: { date: ISODate; time: string }, current: string): ISODate | null {
    const type = this.setting('calendar');
    const precision = this.precision;
    if (!isPickable(parsed.date, { ...this.opt, precision, type })) return null;
    const date = snapToPrecision(parsed.date, precision, type);
    if (!this.setting('time')) return date;
    // Text without a time changes the day only.
    const time = parsed.time || splitDateTime(current).time || '00:00:00';
    return `${date}T${time.slice(0, this.setting('seconds') ? 8 : 5)}`;
  }

  /** Take over a value chosen in the field itself, and report it if it is new. */
  private commit(v: ISOValue, rewriteText = true): void {
    const changed = JSON.stringify(v) !== JSON.stringify(this.value);
    if (changed) this.value = v;
    if (rewriteText) this.refresh();
    if (!changed) return;
    this.picker?.setValue(v);
    this.opt.onSelect?.(this.result());
    if (!v) this.opt.onClear?.();
  }

  private result(): PickerResult {
    const type = this.setting('calendar');
    if (this.isRange) {
      const { start, end } = this.value && typeof this.value === 'object' ? this.value : { start: '', end: '' };
      return { start, end, type };
    }
    return { iso: typeof this.value === 'string' ? this.value : '', type };
  }

  private hasValue(): boolean {
    return !!this.value;
  }

  private uiLang() {
    return resolveLang(this.setting('lang'), this.els?.anchor);
  }

  /** The value as shown in the field. */
  private text(): string {
    return formatValue(this.value, {
      calendar: this.setting('displayCalendar'),
      precision: this.precision,
      time: this.setting('time'),
      seconds: this.setting('seconds'),
      locale: resolveLocale(this.uiLang(), this.opt.locale)
    });
  }

  private markInvalid(invalid: boolean): void {
    const input = this.els?.input;
    // The app's own validation may mark the field through `inputAttrs`.
    const given = this.opt.inputAttrs?.['aria-invalid'];
    if (invalid || given) input?.setAttribute('aria-invalid', String(invalid || given));
    else input?.removeAttribute('aria-invalid');
  }

  /** Show the value in the field. */
  private refresh(): void {
    if (!this.els) return;
    if (this.els.input) this.els.input.value = this.text();
    this.markInvalid(false);
    this.els.clear?.classList.toggle('is-shown', this.hasValue() && !this.opt.disabled && !this.opt.readonly);
    this.refreshNames();
  }

  /** The accessible names, in the field's language. */
  private refreshNames(): void {
    if (!this.els) return;
    const { trigger, clear } = this.els;
    const labels = resolveLabels(this.uiLang(), this.opt.labels);
    clear?.setAttribute('aria-label', labels.clear);
    if (this.iconOnly && trigger) {
      // No field to fill — reflect the value via a tooltip + a "has value" state
      // (so the trigger can pick up an accent when a date is chosen).
      const name = this.opt.inputAttrs?.['aria-label'] || this.opt.placeholder || labels.openPicker;
      trigger.setAttribute('aria-label', String(name));
      const text = this.text();
      if (text) trigger.setAttribute('title', text);
      else trigger.removeAttribute('title');
      trigger.classList.toggle('is-selected', this.hasValue());
    }
  }
}
