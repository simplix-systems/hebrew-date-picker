// picker.ts - The DatePicker controller: tabs, single/range, popup/inline,
// action bar, value management. Wraps one or two CalendarView grids.
import { CalendarView, isPickable, removeTip, snapToPrecision, unitSpan } from './calendar-view';
import { buildClockTime } from './time-clock';
import { el, rebuildKeepingFocus } from './dom';
import { getGlobalConfig, resolveLang, resolveLabels, resolveLocale, watchPageLang } from './config';
import { toISO, parseISO, compareISO, splitDateTime, isOutOfRange, addDays, formatTime, pad2, parseTime } from './dates';
import { gregToHebParts, getMonthsForYear, hebToGreg, sameHebMonthInYear } from './hebrew';
import { toISOValue } from './value';
import type {
  CalendarType,
  CloseReason,
  LiveOptions,
  PickerOptions,
  PickerLabels,
  PickerResult,
  PickerValue,
  RangeBehavior,
  RangePreset,
  ISODate,
  SelectionMode,
  Precision,
  TimeFormat,
  TimeStyle,
  PickerSize,
  MonthFormat,
  HebrewMonthNumbering,
  Lang,
  LangOption,
  Theme
} from './types';

interface Resolved {
  calendar: CalendarType;
  mode: SelectionMode;
  precision: Precision;
  inline: boolean;
  min: ISODate | null;
  max: ISODate | null;
  disabled: boolean;
  readonly: boolean;
  highlightShabbat: boolean;
  highlightHolidays: boolean;
  showParasha: boolean;
  showTooltips: boolean;
  outsideDays: boolean;
  diaspora: boolean;
  time: boolean;
  seconds: boolean;
  timeFormat: TimeFormat;
  timeStyle: TimeStyle;
  gregorianMonthFormat: MonthFormat;
  hebrewMonthFormat: MonthFormat;
  hebrewMonthNumbering: HebrewMonthNumbering;
  monthLeadingZero: boolean;
  rounded: boolean;
  headerBorder: boolean;
  primaryColor: string;
  theme: Theme;
  size: PickerSize;
  compact: boolean;
  closeOnSelect: boolean;
  presets: boolean | RangePreset[];
  rangeBehavior: RangeBehavior;
  emitPartial: boolean;
  closeOnAdjust: boolean;
  singleDayRange: boolean;
  keepAnchorVisible: boolean;
  autoFocus: boolean;
  labels: PickerLabels;
  locale: string;
  onSelect?: (r: PickerResult) => void;
  onRangeStart?: (start: ISODate) => void;
  onClear?: () => void;
  onOpen?: () => void;
  onClose?: (reason: CloseReason) => void;
}

/** The endpoints and their times: startISO, startTime, endISO, endTime. */
type Snapshot = readonly [ISODate, string, ISODate, string];
const same = (a: Snapshot | null, b: Snapshot): boolean => !!a && a.join() === b.join();

/** Any CSS color → [r, g, b] (0–255), or null. Modern color functions (oklch,
 * color-mix, …) don't compute to rgb(), so those are painted and read back. */
function toRGB(color: string): number[] | null {
  const probe = document.createElement('span');
  probe.style.color = color;
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  if (/^rgba?\(/.test(computed)) return (computed.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx || !computed) return null;
  ctx.fillStyle = computed;
  ctx.fillRect(0, 0, 1, 1);
  return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
}

/** Choose dark or white text to sit ON a background color, by its YIQ luminance
 * (the classic contrast heuristic). Falls back to white. */
function onPrimaryColor(color: string): string {
  try {
    const rgb = toRGB(color);
    if (!rgb || rgb.length < 3) return '#ffffff';
    const yiq = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000;
    return yiq >= 150 ? '#111827' : '#ffffff';
  } catch {
    return '#ffffff';
  }
}

/** The popup currently open on each anchor, so a second open() replaces it. */
const openOn = new WeakMap<HTMLElement, DatePicker>();
/** Anchor being given focus back after a close. Its own focus handler commonly
 * opens the picker, which must not happen for this focus. */
let returningFocusTo: HTMLElement | null = null;
/** Numbers the popups, so a field can point at its own (aria-controls). */
let popupCount = 0;
/** The fading copy of the popup that closed last (see fadeOut). */
let ghost: HTMLElement | null = null;
function dropGhost(): void {
  ghost?.remove();
  ghost = null;
}

const TAB_STOPS = 'button, input, select, [tabindex]';
/** Smallest useful popup height before it is allowed to cover its anchor. */
const MIN_POPUP_H = 300;
/** A typeable field stays in view: its popup shrinks to this before covering it. */
const MIN_TYPING_H = 200;
/** A picked day stays on screen this long (ms) while its popup fades away. */
const FADE_MS = 420;
/** Popup distance from the anchor / from the viewport edges. */
const GAP = 6;
const EDGE = 8;

export class DatePicker {
  private opt: Resolved;
  /** Options as given — instance `labels` / `locale` survive a language switch. */
  private readonly own: PickerOptions;
  /** What the app knows the value to be: the last one it gave or was told of. */
  private known: Snapshot = ['', '', '', ''];
  /** The last value this picker reported, until the app sets another. */
  private reported: Snapshot | null = null;
  private panel!: HTMLElement;
  private type: CalendarType;
  private views: CalendarView[] = [];
  private startISO: ISODate = '';
  private endISO: ISODate = '';
  private startTime = '';
  private endTime = '';
  private langOption: LangOption;
  private lang: Lang;
  /** The element the picker belongs to: the inline container or the popup anchor. */
  private host: HTMLElement | null = null;
  private isOpen = false;
  private previewClearTimer: ReturnType<typeof setTimeout> | null = null;
  private detachers: Array<() => void> = [];
  private stopLangWatch: (() => void) | null = null;
  /** Rebuild the time controls from the current value. */
  private timeRefreshers: Array<() => void> = [];
  /** Which range column the user last interacted with ('start' = leading, 'end' = trailing). */
  private lastFocusedCol: 'start' | 'end' = 'start';
  /** The quick-range presets sidebar (range mode, `presets` option). */
  private presetsEl: HTMLElement | null = null;
  private presetsKey = '';
  /** The blocked days the calendars show now, to notice a change. */
  private datesKey: string | undefined;
  private shownRule: PickerOptions['isDateDisabled'];
  private okButton: HTMLButtonElement | null = null;
  private todayButton: HTMLButtonElement | null = null;
  /** Popup: whether the panel sits above the anchor (decided once at open, then
   * reused while repositioning so the side never jitters mid-scroll). */
  private placeAbove = false;
  /** Popup: how far the panel is pushed over the anchor when neither side has room. */
  private overlap = 0;

  constructor(options: PickerOptions = {}) {
    const g = getGlobalConfig();
    this.own = { ...options };
    this.langOption = options.lang ?? g.lang;
    this.lang = resolveLang(this.langOption);
    this.opt = {
      calendar: options.calendar ?? g.calendar,
      mode: options.mode ?? 'single',
      precision: options.precision ?? 'day',
      inline: options.inline ?? false,
      min: options.min ?? null,
      max: options.max ?? null,
      disabled: options.disabled ?? false,
      readonly: options.readonly ?? false,
      highlightShabbat: options.highlightShabbat ?? g.highlightShabbat,
      highlightHolidays: options.highlightHolidays ?? g.highlightHolidays,
      showParasha: options.showParasha ?? g.showParasha,
      showTooltips: options.showTooltips ?? g.showTooltips,
      outsideDays: options.outsideDays ?? g.outsideDays,
      diaspora: options.diaspora ?? g.diaspora,
      time: options.time ?? g.time,
      seconds: options.seconds ?? g.seconds,
      timeFormat: options.timeFormat ?? g.timeFormat,
      timeStyle: options.timeStyle ?? g.timeStyle,
      gregorianMonthFormat: options.gregorianMonthFormat ?? g.gregorianMonthFormat,
      hebrewMonthFormat: options.hebrewMonthFormat ?? g.hebrewMonthFormat,
      hebrewMonthNumbering: options.hebrewMonthNumbering ?? g.hebrewMonthNumbering,
      monthLeadingZero: options.monthLeadingZero ?? g.monthLeadingZero,
      rounded: options.rounded ?? g.rounded,
      headerBorder: options.headerBorder ?? g.headerBorder,
      primaryColor: options.primaryColor ?? g.primaryColor,
      theme: options.theme ?? 'light',
      size: options.size ?? g.size,
      compact: options.compact ?? g.compact,
      closeOnSelect: options.closeOnSelect ?? g.closeOnSelect,
      presets: options.presets ?? false,
      rangeBehavior: options.rangeBehavior ?? g.rangeBehavior,
      emitPartial: options.emitPartial ?? g.emitPartial,
      closeOnAdjust: options.closeOnAdjust ?? options.closeOnSelect ?? g.closeOnSelect,
      singleDayRange: options.singleDayRange ?? g.singleDayRange,
      keepAnchorVisible: options.keepAnchorVisible ?? false,
      autoFocus: options.autoFocus ?? true,
      labels: resolveLabels(this.lang, options.labels),
      locale: resolveLocale(this.lang, options.locale),
      onSelect: options.onSelect,
      onRangeStart: options.onRangeStart,
      onClear: options.onClear,
      onOpen: options.onOpen,
      onClose: options.onClose
    };
    this.type = this.opt.calendar;
    this.datesKey = JSON.stringify(options.disabledDates);
    this.shownRule = options.isDateDisabled;
    this.known = this.parseValue(options.value);
    this.load(this.known);
  }

  // ===== Value state =====

  /** A value as endpoints + times. */
  private parseValue(given: PickerValue | undefined): Snapshot {
    const value = toISOValue(given, this.opt.time);
    const [start, end] = value && typeof value === 'object' ? [value.start, value.end] : [value, ''];
    const time = (t: string): string => (t || '00:00:00').slice(0, this.opt.seconds ? 8 : 5);
    const a = splitDateTime(start);
    const b = splitDateTime(end);
    return [a.date, time(a.time), b.date, time(b.time)];
  }

  private load([startISO, startTime, endISO, endTime]: Snapshot): void {
    Object.assign(this, { startISO, startTime, endISO, endTime });
  }

  private snapshot(): Snapshot {
    return [this.startISO, this.startTime, this.endISO, this.endTime];
  }

  /** Range mode: one end is picked, the other isn't yet. */
  private get isHalf(): boolean {
    return this.opt.mode === 'range' && !this.startISO !== !this.endISO;
  }

  // ===== Mounting =====

  /** Render inline into a container element. Returns this. */
  mount(container: HTMLElement): this {
    this.opt.inline = true;
    this.host = container;
    this.applyLang();
    this.buildPanel();
    container.appendChild(this.panel);
    this.views.forEach((v) => v.fit());
    // The arrow keys mark a day without picking it (Enter picks). Once the focus
    // leaves, show the real value again — as closing a popup does.
    this.panel.addEventListener('focusout', (e) => {
      if (this.opt.mode === 'range' || this.panel.contains((e.relatedTarget as Node | null) ?? null)) return;
      if (same(this.snapshot(), this.known)) return;
      this.load(this.known);
      this.showValue();
    });
    this.refreshContrast();
    this.watchLang();
    return this;
  }

  /**
   * Set --hdp-on-primary (dark/white) from the RESOLVED --hdp-primary, whether
   * it came from the primaryColor option or a stylesheet/theme (e.g. Filament).
   * Runs once the panel is in the DOM so the CSS variable is resolvable. Call it
   * after the page's own theme changed the accent color of an inline picker.
   */
  refreshContrast(): void {
    if (typeof getComputedStyle === 'undefined' || !this.panel) return;
    const primary = getComputedStyle(this.panel).getPropertyValue('--hdp-primary').trim();
    if (primary) this.panel.style.setProperty('--hdp-on-primary', onPrimaryColor(primary));
  }

  /** Whether the popup is currently open. */
  get opened(): boolean {
    return this.isOpen;
  }

  /** `id` of the panel ('' before it is built). */
  get panelId(): string {
    return this.panel?.id ?? '';
  }

  /** Open as a popup anchored to `anchor`. Returns this. */
  open(anchor: HTMLElement): this {
    if (this.opt.disabled || this.opt.readonly || anchor === returningFocusTo) return this;
    this.close();
    openOn.get(anchor)?.close();
    dropGhost();
    this.opt.inline = false;
    this.host = anchor;
    this.applyLang();
    this.buildPanel();
    const opener = document.activeElement as HTMLElement | null;
    this.attachPopup(anchor);
    this.views.forEach((v) => v.fit());
    this.isOpen = true;
    openOn.set(anchor, this);
    this.refreshContrast();
    this.place('side'); // decide the side (above/below) once
    this.watchLang();

    const listen = (target: EventTarget, type: string, fn: (e: never) => void, capture = false): void => {
      target.addEventListener(type, fn as EventListener, capture);
      this.detachers.push(() => target.removeEventListener(type, fn as EventListener, capture));
    };
    listen(window, 'scroll', () => this.place('follow'), true);
    listen(window, 'resize', () => this.place('side'));
    if (typeof ResizeObserver !== 'undefined') {
      // The panel's own height changes too (a 6-row month, another tab).
      const ro = new ResizeObserver(() => this.place('size'));
      ro.observe(this.panel);
      this.detachers.push(() => ro.disconnect());
    }

    // The press that opened the picker (from some other button) must not close it:
    // neither its own mousedown, nor the focus change that follows it.
    const openedAt = performance.now();
    const outside = (e: Event): void => {
      const path = e.composedPath();
      if (e.timeStamp < openedAt || path.includes(this.panel) || path.includes(anchor)) return;
      this.close('outside');
    };
    listen(document, 'mousedown', outside, true);
    let watching = false;
    const watchFocus = (): void => {
      if (!watching) listen(document, 'focusin', outside, true);
      watching = true;
    };
    const timer = setTimeout(watchFocus, 0);
    this.detachers.push(() => clearTimeout(timer));
    // Captured before the page sees it: Esc closes only the picker, not also the
    // modal it was opened from.
    listen(document, 'keydown', (e: KeyboardEvent) => {
      watchFocus(); // on a busy page a quick Tab can come before the timer
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close('escape');
      } else if (e.key === 'Tab' && this.leavesPanel(e)) {
        this.close('tab'); // focus is back on the anchor; Tab goes on from there
      }
    }, true);

    // Give focus back to where it was once the picker closes.
    this.focusBack = opener && anchor.contains(opener)
      ? opener
      : anchor.matches(TAB_STOPS)
        ? anchor
        : anchor.querySelector<HTMLElement>('input') ?? anchor.querySelector<HTMLElement>(TAB_STOPS);

    // Focus the calendar grid so keyboard nav works — unless the anchor keeps
    // focus (e.g. a typeable input whose caret must stay put).
    if (this.opt.autoFocus) this.focus();
    this.opt.onOpen?.();
    return this;
  }

  private focusBack: HTMLElement | null = null;

  /** Move keyboard focus into the calendar grid. */
  focus(): void {
    this.views[0]?.focus();
  }

  /** Move focus into the calendar grid and act on `key` there. */
  pressKey(key: string, shiftKey = false): void {
    this.views[0]?.pressKey(key, shiftKey);
  }

  /** Add the panel to the page. Around a modal dialog, <body> is inert (or behind
   * a focus trap), so the panel goes INSIDE the dialog — as a popover, which
   * keeps the dialog's own overflow / transforms from clipping it. */
  private attachPopup(anchor: HTMLElement): void {
    const popover = typeof this.panel.showPopover === 'function';
    const modal = anchor.closest<HTMLElement>(popover ? 'dialog[open], [aria-modal="true"]' : 'dialog[open]');
    const given = this.own.appendTo;
    const place = typeof given === 'string' ? document.querySelector<HTMLElement>(given) : given;
    const parent = place ?? modal ?? document.body;
    this.applyZIndex();
    parent.appendChild(this.panel);
    // A popover paints above everything. Outside a dialog, a z-index of the app's
    // own says that some things should stay above the popup.
    if (parent !== document.body && popover && (modal || this.zIndex === null)) {
      this.panel.setAttribute('popover', 'manual');
      this.panel.showPopover();
    }
  }

  private get zIndex(): number | null {
    return this.own.zIndex ?? getGlobalConfig().zIndex;
  }

  private applyZIndex(): void {
    this.panel.style.setProperty('--hdp-z-index', this.zIndex === null ? '' : String(this.zIndex));
  }

  /** Whether this Tab press moves past the panel's first / last control. */
  private leavesPanel(e: KeyboardEvent): boolean {
    const active = document.activeElement;
    if (!this.panel.contains(active)) return false;
    const stops = [...this.panel.querySelectorAll<HTMLElement>(TAB_STOPS)].filter(
      (el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0
    );
    return active === (e.shiftKey ? stops[0] : stops[stops.length - 1]);
  }

  /** Close the popup (a no-op when it isn't open). */
  close(reason: CloseReason = 'api'): void {
    if (!this.isOpen) return;
    const { singleDayRange, disabled, readonly } = this.opt;
    if (singleDayRange && reason !== 'escape' && !disabled && !readonly) {
      this.completeRange();
      if (!this.isOpen) return; // the app closed it when it got the value
    }
    // What the user marked but didn't confirm (half a range, an arrow-key move) is
    // dropped, so reopening shows the real value.
    this.load(this.known);
    const hadFocus = this.panel.contains(document.activeElement);
    if (reason === 'select') this.fadeOut();
    this.teardown();
    this.panel.remove();
    if (hadFocus && reason !== 'outside' && reason !== 'api') this.returnFocus();
    if (this.opt.onClose) this.opt.onClose(reason);
  }

  /** Closing on a pick: a copy of the panel, with the pick marked in it, stays for
   * a moment and fades away — so the user sees what was taken. The picker itself
   * is closed at once; the copy takes no clicks and no focus. */
  private fadeOut(): void {
    dropGhost();
    const parent = this.panel.parentElement;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!parent || still || typeof this.panel.animate !== 'function') return;
    const copy = this.panel.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.removeAttribute('role');
    copy.setAttribute('aria-hidden', 'true');
    copy.setAttribute('inert', '');
    copy.classList.add('hdp-closing');
    const scrolled = [...this.panel.querySelectorAll<HTMLElement>('.hdp-body, .hdp-presets-list')].map((e) => e.scrollTop);
    parent.appendChild(copy);
    if (copy.hasAttribute('popover')) copy.showPopover();
    copy.querySelectorAll<HTMLElement>('.hdp-body, .hdp-presets-list').forEach((e, i) => { e.scrollTop = scrolled[i]; });
    ghost = copy;
    const fade = copy.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-out' });
    const done = (): void => {
      copy.remove();
      if (ghost === copy) ghost = null;
    };
    fade.onfinish = fade.oncancel = done;
    setTimeout(done, FADE_MS + 100); // a page that isn't being drawn runs no animation
  }

  private returnFocus(): void {
    const el = this.focusBack;
    if (!el || !el.isConnected) return;
    // On a touch screen, focusing a typeable field pops the on-screen keyboard.
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    if (touch && el.tagName === 'INPUT' && el.inputMode !== 'none') return;
    returningFocusTo = this.host;
    el.focus({ preventScroll: true });
    returningFocusTo = null;
  }

  /** Remove everything (inline or popup). */
  destroy(): void {
    if (this.isOpen) dropGhost();
    this.teardown();
    if (this.panel) this.panel.remove();
  }

  private teardown(): void {
    this.isOpen = false;
    if (this.host && openOn.get(this.host) === this) openOn.delete(this.host);
    if (this.previewClearTimer !== null) {
      clearTimeout(this.previewClearTimer);
      this.previewClearTimer = null;
    }
    this.detachers.forEach((d) => d());
    this.detachers = [];
    this.stopLangWatch?.();
    this.stopLangWatch = null;
    this.views.forEach((v) => v.destroy());
    this.views = [];
    this.timeRefreshers = [];
    removeTip(); // never leave an orphaned day tooltip in the DOM
  }

  // ===== Language & theme =====

  /** Re-resolve language-dependent options. Returns whether the language changed. */
  private applyLang(): boolean {
    const lang = resolveLang(this.langOption, this.host);
    if (lang === this.lang) return false;
    this.lang = lang;
    this.opt.labels = resolveLabels(lang, this.own.labels);
    this.opt.locale = resolveLocale(lang, this.own.locale);
    return true;
  }

  private watchLang(): void {
    if (this.langOption !== 'auto' || this.stopLangWatch || !this.host) return;
    if (!this.isOpen && !this.opt.inline) return; // a closed popup has nothing to redraw
    this.stopLangWatch = watchPageLang(() => this.syncLang());
  }

  private syncLang(): void {
    if (!this.applyLang() || !this.panel) return;
    this.applyDir();
    this.renderPanel();
  }

  private applyDir(): void {
    const ltr = this.lang === 'en';
    this.panel.dir = ltr ? 'ltr' : 'rtl';
    this.panel.classList.toggle('hdp-ltr', ltr);
  }

  /** Switch the UI language at runtime ('he' | 'en' | 'auto'); flips RTL/LTR and
   * labels. Labels given to this picker are kept. */
  setLang(lang: LangOption): void {
    this.langOption = lang;
    if (lang !== 'auto') {
      this.stopLangWatch?.();
      this.stopLangWatch = null;
    }
    this.syncLang();
    this.watchLang();
  }

  /** Switch the color theme at runtime ('light' | 'dark' | 'auto'). */
  setTheme(theme: Theme): void {
    if (theme === this.opt.theme) return;
    this.opt.theme = theme;
    if (this.panel) {
      this.panel.classList.toggle('hdp-dark', theme === 'dark');
      this.panel.classList.toggle('hdp-theme-auto', theme === 'auto');
      this.refreshContrast();
    }
  }

  /** Enable / disable the picker at runtime. Disabling closes an open popup. */
  setDisabled(disabled: boolean): void {
    this.opt.disabled = disabled;
    if (disabled) this.close();
    if (this.panel) this.applyDisabled();
  }

  private applyDisabled(): void {
    this.panel.classList.toggle('hdp-disabled', this.opt.disabled);
    this.panel.toggleAttribute('inert', this.opt.disabled);
  }

  /** Make the picker read-only (or not) at runtime. Closes an open popup. */
  setReadonly(readonly: boolean): void {
    if (readonly === this.opt.readonly) return;
    this.opt.readonly = readonly;
    if (readonly) this.close();
    if (!this.panel) return;
    this.panel.classList.toggle('hdp-readonly', readonly);
    this.renderPanel();
  }

  /**
   * Change some options in place: `presets`, `disabledDates`, `isDateDisabled`,
   * `appendTo`, `zIndex`, `disabled` and `readonly`. An open popup stays open, on
   * the month it shows.
   */
  update(options: LiveOptions): void {
    if ('disabled' in options && !!options.disabled !== this.opt.disabled) this.setDisabled(!!options.disabled);
    if ('readonly' in options) this.setReadonly(!!options.readonly);
    Object.assign(this.own, options);
    this.opt.presets = this.own.presets ?? false;
    if (!this.panel) return;
    if (!this.opt.inline) this.applyZIndex();
    const { disabledDates, isDateDisabled } = this.own;
    const datesKey = JSON.stringify(disabledDates);
    if (datesKey !== this.datesKey || isDateDisabled !== this.shownRule) {
      this.datesKey = datesKey;
      this.shownRule = isDateDisabled;
      this.views.forEach((v) => v.update({ disabledDates, isDateDisabled }));
    }
    this.refreshPresets();
    this.refreshActions();
  }

  getValue(): PickerResult {
    return this.result();
  }

  /**
   * Programmatically set the picker's value while it stays open, WITHOUT
   * reopening or stealing focus (so it can mirror an external input the user is
   * typing into). Accepts an ISO date/datetime or a Date, a {start,end} range, or
   * null to clear. Does not emit `onSelect`. Setting the value it already has
   * changes nothing — the visible month stays put, and so does a range that is
   * only half picked.
   */
  setValue(value: PickerValue): void {
    const next = this.parseValue(value);
    const clears = !next[0] && !next[2] && !same(this.snapshot(), next);
    if (same(this.known, next) && !clears) return;
    this.known = next;
    this.reported = null;
    this.load(next);
    this.showValue();
  }

  /** Show the current value in the calendars and time controls. */
  private showValue(): void {
    this.views[0]?.setValue(this.startISO || null);
    if (this.opt.mode === 'range') {
      this.views[1]?.setValue(this.endISO || null);
      this.refreshRange();
    }
    this.timeRefreshers.forEach((refresh) => refresh());
  }

  // ===== Build =====
  private buildPanel(): void {
    this.panel = document.createElement('div');
    this.panel.className =
      'hdp' +
      (this.opt.inline ? ' hdp-inline' : ' hdp-popup') +
      ' hdp-size-' + this.opt.size +
      (this.opt.compact ? ' hdp-compact' : '') +
      (this.opt.rounded ? ' hdp-rounded' : '') +
      (this.opt.headerBorder ? '' : ' hdp-head-plain') +
      (this.opt.theme === 'dark' ? ' hdp-dark' : '') +
      (this.opt.theme === 'auto' ? ' hdp-theme-auto' : '');
    this.panel.id = `hdp-panel-${++popupCount}`;
    if (!this.opt.inline) this.panel.setAttribute('role', 'dialog');
    this.applyDir();
    this.applyDisabled();
    this.panel.classList.toggle('hdp-readonly', this.opt.readonly);
    // `inert` stops real input; this also stops scripted clicks and older browsers.
    ['click', 'mousedown', 'keydown', 'input', 'change'].forEach((type) =>
      this.panel.addEventListener(type, (e) => {
        if (!this.opt.disabled) return;
        e.stopImmediatePropagation();
        if ((e as KeyboardEvent).key !== 'Tab') e.preventDefault();
      }, true)
    );
    if (this.opt.primaryColor) {
      this.panel.style.setProperty('--hdp-primary', this.opt.primaryColor);
      this.panel.style.setProperty(
        '--hdp-primary-soft',
        `color-mix(in srgb, ${this.opt.primaryColor} 14%, transparent)`
      );
    }
    this.renderPanel();
  }

  private renderPanel(): void {
    // A rebuild removes the focused control; without focus, the next Tab would
    // leave the popup and close it.
    const active = (this.panel.getRootNode() as Document | ShadowRoot).activeElement;
    const focused = !active || !this.panel.contains(active) ? null : active.closest('.hdp-cal') ? 'grid' : 'tab';
    this.panel.innerHTML = '';
    if (!this.opt.inline) this.panel.setAttribute('aria-label', this.opt.labels.popupTitle);
    this.views.forEach((v) => v.destroy());
    this.views = [];
    this.timeRefreshers = [];

    // Tabs: they switch the calendar system
    const tabs = document.createElement('div');
    tabs.className = 'hdp-tabs';
    const order: CalendarType[] =
      this.opt.calendar === 'hebrew' ? ['hebrew', 'gregorian'] : ['gregorian', 'hebrew'];
    order.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hdp-tab' + (this.type === t ? ' is-active' : '');
      b.textContent = t === 'gregorian' ? this.opt.labels.gregorianTab : this.opt.labels.hebrewTab;
      b.onclick = (e) => {
        e.stopPropagation();
        this.type = t;
        this.renderPanel();
      };
      tabs.appendChild(b);
    });
    this.panel.appendChild(tabs);

    const body = document.createElement('div');
    body.className = 'hdp-body' + (this.opt.mode === 'range' ? ' hdp-range' : '');
    this.panel.appendChild(body);

    this.presetsEl = null;
    if (this.opt.mode === 'range') {
      body.appendChild(this.buildRangeColumn('start'));
      body.appendChild(this.buildRangeColumn('end'));
      this.refreshPresets();
    } else {
      const col = document.createElement('div');
      col.className = 'hdp-col';
      // The calendar renders into its OWN element (it clears that element on
      // every re-render). The time control is a sibling in the column, so a
      // day click no longer wipes it out.
      const grid = document.createElement('div');
      col.appendChild(grid);
      this.views.push(this.makeView(grid, (iso) => {
        this.startISO = iso;
        this.emit();
        if (!this.opt.time && this.opt.closeOnSelect) this.close('select');
      }, {
        value: this.startISO || null,
        // Arrow keys move the selection; it is committed by Enter or OK.
        onChange: (iso) => { this.startISO = iso; },
        // Double-clicking a day always picks it and closes — even when
        // closeOnSelect is false or a time picker is shown.
        onDblPick: (iso) => this.onSingleDbl(iso)
      }));
      if (this.opt.time) {
        this.addTimeControl(col, () => this.startTime, (t) => { this.startTime = t; this.emitTime(); });
      }
      body.appendChild(col);
    }

    this.panel.appendChild(this.buildActions());
    this.refreshActions();
    if (this.isOpen) this.place('size'); // a new body: size and scroll it again
    if (focused === 'grid') this.focus();
    else if (focused) this.panel.querySelector<HTMLElement>('.hdp-tab.is-active')?.focus({ preventScroll: true });
  }

  // ===== Quick-range presets (range mode) =====

  /** Resolve the preset list (custom array or the built-ins) to static ranges,
   * evaluated against the ACTIVE calendar tab. */
  private resolvedPresets(): Array<{ label: string; start: ISODate; end: ISODate; disabled: boolean }> {
    const list: RangePreset[] = Array.isArray(this.opt.presets)
      ? this.opt.presets
      : builtinPresets(this.opt.labels);
    const { min, max } = this.opt;
    const lo = splitDateTime(min).date;
    const hi = splitDateTime(max).date;
    return list.map((p) => {
      let { start, end } = typeof p.range === 'function' ? p.range(this.type) : p.range;
      // a month / year picker reports the first day of the unit, here too
      start = snapToPrecision(start, this.opt.precision, this.type);
      end = snapToPrecision(end, this.opt.precision, this.type);
      let disabled = isOutOfRange(start, end, min, max);
      if (!disabled) {
        // A range that sticks out of what may be picked is cut to the part inside.
        if (lo && compareISO(start, lo) < 0) start = lo;
        if (hi && compareISO(end, hi) > 0) end = hi;
        const free = this.cutBlockedEnds(start, end);
        if (free) [start, end] = free;
        else disabled = true;
      }
      return { label: p.label, start, end, disabled: disabled || this.opt.readonly };
    });
  }

  /** Move the ends of a range inward past blocked days; null when all are blocked. */
  private cutBlockedEnds(start: ISODate, end: ISODate): [ISODate, ISODate] | null {
    if (this.opt.precision !== 'day' || !(this.own.disabledDates || this.own.isDateDisabled)) return [start, end];
    const free = (iso: ISODate): boolean => this.canPick(iso);
    while (compareISO(start, end) <= 0 && !free(start)) start = toISO(addDays(parseISO(start)!, 1));
    while (compareISO(start, end) <= 0 && !free(end)) end = toISO(addDays(parseISO(end)!, -1));
    return compareISO(start, end) <= 0 ? [start, end] : null;
  }

  private canPick(iso: ISODate): boolean {
    const { min, max, precision } = this.opt;
    const { disabledDates, isDateDisabled } = this.own;
    return isPickable(iso, { type: this.type, precision, min, max, disabledDates, isDateDisabled });
  }

  /** Show the presets sidebar as the options (and today's date) have it now. An
   * unchanged list is left alone, so a hover or focus in it survives. */
  private refreshPresets(): void {
    if (this.opt.mode !== 'range') return;
    const list = this.opt.presets ? this.resolvedPresets() : null;
    const key = JSON.stringify(list);
    if (this.presetsEl && key === this.presetsKey) return;
    this.presetsKey = key;
    this.presetsEl?.remove();
    this.presetsEl = null;
    if (!list) return;
    this.presetsEl = this.buildPresets(list);
    this.panel.querySelector('.hdp-body')!.prepend(this.presetsEl);
    this.updatePresetActive();
  }

  private buildPresets(presets: ReturnType<DatePicker['resolvedPresets']>): HTMLElement {
    const wrap = el('div', 'hdp-presets');
    // The list takes the height of the calendars and scrolls when it is longer.
    const list = wrap.appendChild(el('div', 'hdp-presets-list'));
    presets.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hdp-preset';
      b.textContent = p.label;
      b.dataset.start = p.start;
      b.dataset.end = p.end;
      b.disabled = p.disabled;
      if (this.opt.showTooltips) b.title = this.rangeText(p.start, p.end);
      b.onclick = (e) => {
        e.stopPropagation();
        this.applyPreset(p.start, p.end);
      };
      list.appendChild(b);
    });
    // Trailing "custom" item: highlighted whenever the current range matches no
    // preset; clicking it just moves focus to the calendars for a manual pick.
    const custom = document.createElement('button');
    custom.type = 'button';
    custom.className = 'hdp-preset hdp-preset-custom';
    custom.textContent = this.opt.labels.presetCustom;
    custom.onclick = (e) => {
      e.stopPropagation();
      this.views[0]?.focus();
    };
    list.appendChild(custom);
    return wrap;
  }

  private applyPreset(start: ISODate, end: ISODate): void {
    this.startISO = start;
    this.endISO = end;
    // Navigate both calendars to the chosen endpoints so the range is visible.
    this.showValue();
    this.emit();
    if (!this.opt.time && this.opt.closeOnSelect) this.close('select');
  }

  /** Highlight the preset matching the committed range (or "custom" when none). */
  private updatePresetActive(): void {
    if (!this.presetsEl) return;
    const complete = !!this.startISO && !!this.endISO;
    const [a, b] = complete ? this.sortedRange() : ['', ''];
    let matched = false;
    this.presetsEl.querySelectorAll<HTMLElement>('.hdp-preset').forEach((item) => {
      if (item.classList.contains('hdp-preset-custom')) return;
      const on = complete && item.dataset.start === a && item.dataset.end === b;
      item.classList.toggle('is-active', on);
      if (on) matched = true;
    });
    this.presetsEl
      .querySelector('.hdp-preset-custom')
      ?.classList.toggle('is-active', complete && !matched);
  }

  private buildRangeColumn(which: 'start' | 'end'): HTMLElement {
    const col = document.createElement('div');
    col.className = 'hdp-col';
    // Remember which column the user last touched, so the "Today" action knows
    // whether it should land in the start or the end calendar.
    const track = () => { this.lastFocusedCol = which; };
    col.addEventListener('mousedown', track, true);
    col.addEventListener('focusin', track);
    const label = document.createElement('div');
    label.className = 'hdp-col-label';
    label.textContent = which === 'start' ? this.opt.labels.rangeStart : this.opt.labels.rangeEnd;
    col.appendChild(label);
    const grid = document.createElement('div');
    col.appendChild(grid);
    const [lo, hi] = this.rangeForDisplay();
    this.views.push(
      this.makeView(grid, (iso) => this.onRangeClick(iso, which), {
        value: (which === 'start' ? this.startISO : this.endISO) || null,
        openOn: which === 'start' ? null : this.nextMonthISO(this.startISO),
        rangeStart: lo,
        rangeEnd: hi,
        onDblPick: (iso) => this.onRangeDbl(iso),
        markSelected: false,
        // Mirror the hover preview across BOTH calendars (not just the one the
        // pointer is over): hovering a day in either grid highlights the whole
        // prospective range in both.
        onHover: (iso) => this.previewAll(iso),
        onHoverEnd: () => this.scheduleClearPreview()
      })
    );
    if (this.opt.time) {
      const getT = which === 'start' ? () => this.startTime : () => this.endTime;
      const setT = which === 'start'
        ? (t: string) => { this.startTime = t; this.emitTime(); }
        : (t: string) => { this.endTime = t; this.emitTime(); };
      this.addTimeControl(col, getT, setT);
    }
    return col;
  }

  // Range selection has two phases:
  //  1) BEFORE a full range exists — a click *sequence*: the first click sets
  //     the start, the second sets the end. This works within a single calendar
  //     (click day A then day B in the same grid) or across both.
  //  2) AFTER a full range exists, by `rangeBehavior`:
  //     'adjust'  — *column-aware*: a click in the start calendar moves the START
  //                 (keeping the end), a click in the end calendar moves the END.
  //                 So clicking inside an existing range shrinks it from that side
  //                 instead of wiping it.
  //     'restart' — the click is the first one of a new range.
  // Endpoints are normalised so start ≤ end.
  private onRangeClick(iso: ISODate, which: 'start' | 'end'): void {
    const complete = !!this.startISO && !!this.endISO;
    const adjusts = complete && this.opt.rangeBehavior !== 'restart';
    if (complete && !adjusts) {
      this.startISO = iso;
      this.endISO = '';
    } else if (complete ? which === 'start' : !this.startISO) {
      this.startISO = iso;
    } else {
      this.endISO = iso;
    }
    if (this.startISO && this.endISO && compareISO(this.startISO, this.endISO) > 0) {
      const t = this.startISO; this.startISO = this.endISO; this.endISO = t;
    }
    this.refreshRange();
    if (this.isHalf) this.opt.onRangeStart?.(this.combine(this.startISO, this.startTime));
    this.emit();
    const closes = adjusts ? this.opt.closeOnAdjust : this.opt.closeOnSelect;
    if (!this.isHalf && !this.opt.time && closes) this.close('select');
  }

  private onRangeDbl(iso: ISODate): void {
    this.startISO = iso;
    this.endISO = iso;
    this.refreshRange();
    // Double-click always commits + closes, regardless of closeOnSelect / time.
    this.confirm();
  }

  // Single mode: double-clicking a day picks it and closes the popup, even when
  // closeOnSelect is false or a time picker is shown.
  private onSingleDbl(iso: ISODate): void {
    this.startISO = iso;
    this.confirm();
  }

  // For highlighting: when only one endpoint is chosen, that endpoint is the
  // range start and the end is null (so the views know we're mid-pick and can
  // show the hover preview). When both are set, return them sorted.
  private rangeForDisplay(): [ISODate | null, ISODate | null] {
    if (this.startISO && this.endISO) {
      const [a, b] = this.sortedRange();
      return [a, b];
    }
    return [this.startISO || this.endISO || null, null];
  }

  private refreshRange(): void {
    const [lo, hi] = this.rangeForDisplay();
    this.views.forEach((v) => v.setRange(lo, hi));
    this.refreshActions();
    this.updatePresetActive();
  }

  // Show the prospective range (start → hovered) on BOTH calendars while the
  // pointer is over either grid (mid-pick: a start is chosen, no end yet).
  private previewAll(iso: ISODate): void {
    if (this.previewClearTimer !== null) {
      clearTimeout(this.previewClearTimer);
      this.previewClearTimer = null;
    }
    // Preview only while exactly one endpoint is chosen; anchor from it.
    const bothSet = !!this.startISO && !!this.endISO;
    const anchor = this.startISO || this.endISO;
    if (anchor && !bothSet) {
      this.views.forEach((v) => v.previewFrom(anchor, iso));
    }
  }
  // Defer the clear so moving the pointer from one calendar to the other (which
  // fires mouseleave then mouseenter) doesn't flash the highlight off.
  private scheduleClearPreview(): void {
    if (this.previewClearTimer !== null) clearTimeout(this.previewClearTimer);
    this.previewClearTimer = setTimeout(() => {
      this.views.forEach((v) => v.clearPreviewPublic());
      this.previewClearTimer = null;
    }, 60);
  }

  private makeView(
    host: HTMLElement,
    onPick: (iso: ISODate) => void,
    viewOpts: {
      value: ISODate | null;
      openOn?: ISODate | null;
      onChange?: (iso: ISODate) => void;
      rangeStart?: ISODate | null;
      rangeEnd?: ISODate | null;
      onDblPick?: (iso: ISODate) => void;
      markSelected?: boolean;
      onHover?: (iso: ISODate) => void;
      onHoverEnd?: () => void;
    }
  ): CalendarView {
    return new CalendarView(host, {
      type: this.type,
      precision: this.opt.precision,
      labels: this.opt.labels,
      locale: this.opt.locale,
      gregorianMonthFormat: this.opt.gregorianMonthFormat,
      hebrewMonthFormat: this.opt.hebrewMonthFormat,
      hebrewMonthNumbering: this.opt.hebrewMonthNumbering,
      monthLeadingZero: this.opt.monthLeadingZero,
      highlightShabbat: this.opt.highlightShabbat,
      highlightHolidays: this.opt.highlightHolidays,
      showParasha: this.opt.showParasha,
      showTooltips: this.opt.showTooltips,
      outsideDays: this.opt.outsideDays,
      diaspora: this.opt.diaspora,
      min: this.opt.min,
      max: this.opt.max,
      disabledDates: this.own.disabledDates,
      isDateDisabled: this.own.isDateDisabled,
      readonly: this.opt.readonly,
      onPick,
      ...viewOpts
    });
  }

  private timeStyleNorm(): 'native' | 'dropdown' | 'stepper' | 'clock' {
    switch (this.opt.timeStyle) {
      case 'native': return 'native';
      case 'stepper': return 'stepper';
      case 'clock':
      case 'mobile': return 'clock';
      default: return 'dropdown';
    }
  }

  /** Append a time control that can be rebuilt when the value changes from outside. */
  private addTimeControl(col: HTMLElement, get: () => string, set: (t: string) => void): void {
    const build = (): HTMLElement => {
      const el = this.buildTimeControl(get, set);
      el.toggleAttribute('inert', this.opt.readonly);
      return el;
    };
    let node = build();
    col.appendChild(node);
    this.timeRefreshers.push(() => {
      const fresh = build();
      node.replaceWith(fresh);
      node = fresh;
    });
  }

  // Time picker control (per column). Styles: native | dropdown | stepper | clock.
  private buildTimeControl(get: () => string, set: (t: string) => void): HTMLElement {
    const is12 = this.opt.timeFormat === '12';
    const withSec = this.opt.seconds;
    const style = this.timeStyleNorm();
    if (style === 'clock') return buildClockTime({ is12, seconds: withSec, labels: this.opt.labels, get, set });
    if (style === 'native') return buildNativeTime(get, set, withSec);

    const wrap = el('div', 'hdp-time hdp-time-' + style);
    const store = (h: number, m: number, s: number): void => {
      set(formatTime(h, m, s, withSec));
      render();
    };
    const colonNode = () => {
      const c = el('span', 'hdp-time-colon');
      c.textContent = ':';
      return c;
    };
    const render = (): void => rebuildKeepingFocus(wrap, draw);
    const draw = (): void => {
      wrap.innerHTML = '';
      const [hh, mm, ss] = parseTime(get());
      const dispHour = is12 ? ((hh + 11) % 12) + 1 : hh;
      const ampm = hh < 12 ? 'AM' : 'PM';

      if (style === 'stepper') {
        wrap.appendChild(stepper(
          dispHour,
          (delta) => store(hh + delta, mm, ss),
          (v) => store(is12 ? to24(v, ampm) : v, mm, ss),
          is12 ? 1 : 0,
          is12 ? 12 : 23
        ));
        wrap.appendChild(colonNode());
        wrap.appendChild(stepper(mm, (delta) => store(hh, mm + delta, ss), (v) => store(hh, v, ss), 0, 59));
        if (withSec) {
          wrap.appendChild(colonNode());
          wrap.appendChild(stepper(ss, (delta) => store(hh, mm, ss + delta), (v) => store(hh, mm, v), 0, 59));
        }
        if (is12) {
          const t = el('button', 'hdp-time-ampm');
          t.type = 'button';
          t.textContent = ampm;
          t.onclick = (e) => { e.stopPropagation(); store((hh + 12) % 24, mm, ss); };
          wrap.appendChild(t);
        }
      } else {
        // dropdown selects
        const hourSel = sel(
          range(is12 ? 1 : 0, is12 ? 12 : 23).map((v) => [pad2(v), v]),
          dispHour,
          (v) => store(is12 ? to24(Number(v), ampm) : Number(v), mm, ss)
        );
        const minSel = sel(
          range(0, 59).map((v) => [pad2(v), v]),
          mm,
          (v) => store(hh, Number(v), ss)
        );
        hourSel.setAttribute('aria-label', this.opt.labels.hour);
        minSel.setAttribute('aria-label', this.opt.labels.minute);
        wrap.appendChild(hourSel);
        wrap.appendChild(colonNode());
        wrap.appendChild(minSel);
        if (withSec) {
          wrap.appendChild(colonNode());
          wrap.appendChild(sel(
            range(0, 59).map((v) => [pad2(v), v]),
            ss,
            (v) => store(hh, mm, Number(v))
          ));
        }
        if (is12) {
          wrap.appendChild(sel([['AM', 'AM'], ['PM', 'PM']] as [string, string][], ampm, (v) => {
            store(to24(dispHour, String(v)), mm, ss);
          }));
        }
      }
    };
    render();
    return wrap;
  }

  private buildActions(): HTMLElement {
    const actions = document.createElement('div');
    actions.className = 'hdp-actions';
    const L = this.opt.labels;

    const clear = btn('hdp-btn hdp-btn-ghost', L.clear, () => {
      const had = this.known[0] || this.known[2];
      this.load(this.parseValue(null));
      this.showValue(); // an inline picker stays on screen, so unmark its days
      if (had) {
        this.emit();
        this.opt.onClear?.();
      }
      this.close('select');
    });

    const today = btn('hdp-btn hdp-btn-ghost', L.today, () => {
      const iso = snapToPrecision(toISO(new Date()), this.opt.precision, this.type);
      if (this.opt.mode === 'range') {
        // Behave like clicking "today" as the next natural pick in the range
        // sequence: with nothing chosen yet it lands in the start (leading)
        // calendar; once a start exists (mid-pick) it lands in the end calendar
        // and completes the range. On an already-complete range, adjust whichever
        // column the user last touched (or start over, by `rangeBehavior`).
        const complete = !!this.startISO && !!this.endISO;
        const which: 'start' | 'end' = !complete
          ? (this.startISO ? 'end' : 'start')
          : this.opt.rangeBehavior === 'restart' ? 'start' : this.lastFocusedCol;
        const viewIdx = which === 'start' ? 0 : this.views.length - 1;
        this.views[viewIdx]?.setValue(iso); // navigate that grid to today first
        this.onRangeClick(iso, which);
      } else {
        this.startISO = iso;
        this.views[0]?.setValue(iso);
        this.emit();
        if (!this.opt.time && this.opt.closeOnSelect) this.close('select');
      }
    });

    const ok = btn('hdp-btn hdp-btn-primary', L.confirm, () => this.confirm());
    if (this.opt.showTooltips) ok.title = `${L.confirm} (Enter)`;
    clear.disabled = this.opt.readonly;
    this.okButton = ok;
    this.todayButton = today;

    actions.appendChild(clear);
    actions.appendChild(today);
    if (this.opt.time && !this.opt.inline) {
      // Shown only while the popup is too short to show everything (`hdp-capped`).
      const time = btn('hdp-btn hdp-btn-ghost hdp-btn-time', '', () => this.scrollToTime());
      time.innerHTML = CLOCK_ICON;
      time.setAttribute('aria-label', L.pickTime);
      time.title = L.pickTime;
      actions.appendChild(time);
    }
    const spacer = document.createElement('div');
    spacer.style.flex = '1';
    actions.appendChild(spacer);
    if (this.opt.mode === 'range') {
      const hint = document.createElement('div');
      hint.className = 'hdp-range-hint';
      actions.appendChild(hint);
    }
    actions.appendChild(ok);
    return actions;
  }

  /** What the action bar shows for the current value and options. */
  private refreshActions(): void {
    const { readonly, emitPartial, singleDayRange } = this.opt;
    if (this.todayButton) this.todayButton.disabled = readonly || !this.canPick(toISO(new Date()));
    // Half a range can't be confirmed, unless the app takes it as it is.
    if (this.okButton) this.okButton.disabled = readonly || (this.isHalf && !emitPartial && !singleDayRange);
    const hint = this.panel.querySelector('.hdp-range-hint');
    if (!hint) return;
    if (this.isHalf) hint.textContent = this.rangeText(this.startISO || this.endISO, '…');
    else hint.textContent = this.startISO ? this.rangeText(...this.sortedRange()) : '';
  }

  /** "start → end", with the arrow pointing along the reading direction. */
  private rangeText(a: ISODate, b: ISODate): string {
    return `${a} ${this.lang === 'en' ? '→' : '←'} ${b}`;
  }

  private sortedRange(): [ISODate, ISODate] {
    if (compareISO(this.startISO, this.endISO) <= 0) return [this.startISO, this.endISO];
    return [this.endISO, this.startISO];
  }

  private combine(date: ISODate, time: string): ISODate {
    if (!date) return '';
    return this.opt.time ? `${date}T${time}` : date;
  }

  private result(): PickerResult {
    if (this.opt.mode === 'range') {
      let aDT = this.combine(this.startISO, this.startTime);
      let bDT = this.combine(this.endISO, this.endTime);
      if (aDT && bDT && compareISO(aDT, bDT) > 0) {
        const t = aDT; aDT = bDT; bDT = t;
      }
      return { start: aDT, end: bDT, type: this.type };
    }
    return { iso: this.combine(this.startISO, this.startTime), type: this.type };
  }

  /** Report the value. Half a range is reported only with `emitPartial`. */
  private emit(): void {
    if (this.isHalf && !this.opt.emitPartial) return;
    this.reported = this.snapshot();
    // A range is reported with its ends in order — on one day, by their times.
    // That is what the app hands back, so it must not look like a new value.
    const [a, at, b, bt] = this.reported;
    const swapped = !!a && !!b && compareISO(this.combine(a, at), this.combine(b, bt)) > 0;
    this.known = swapped ? [b, bt, a, at] : this.reported;
    this.opt.onSelect?.(this.result());
  }

  /** A time was chosen; without a date there is nothing to report yet. */
  private emitTime(): void {
    if (this.startISO || this.endISO) this.emit();
  }

  /** `singleDayRange`: take the only day picked as both ends. */
  private completeRange(): void {
    if (!this.isHalf) return;
    this.startISO = this.endISO = this.startISO || this.endISO;
    this.refreshRange();
    this.emit();
  }

  /** OK / double-click: report the value, unless that was just done, and close. */
  private confirm(): void {
    if (this.opt.singleDayRange) this.completeRange();
    if (!same(this.reported, this.snapshot())) this.emit();
    this.close('select');
  }

  /** What the end calendar opens on: the month after `base` in the active calendar. */
  private nextMonthISO(base: ISODate): ISODate {
    const [, last] = unitSpan(parseISO(base) ?? new Date(), 'month', this.type);
    return toISO(addDays(parseISO(last)!, 1));
  }

  // ===== Popup positioning =====
  // The panel is fixed-positioned and re-placed on every scroll/resize, tracking
  // the anchor's LIVE rect. It opens inside the viewport; after that `top` follows
  // the anchor (and is NOT clamped to the viewport), so the panel scrolls WITH the
  // anchor and leaves the screen gradually as the anchor does — instead of staying
  // pinned to the viewport edge in the user's face.
  //
  // `what`: 'side'   — opening / viewport resize: pick above or below, then size;
  //         'size'   — the panel's content changed: keep the side;
  //         'follow' — the page scrolled: just track the anchor.
  private place(what: 'side' | 'size' | 'follow'): void {
    const anchor = this.host;
    if (!anchor || !this.isOpen) return;
    const style = this.panel.style;
    const r = anchor.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = document.documentElement.clientWidth || window.innerWidth;

    if (what !== 'follow') {
      // Measuring at full height would send a scrolled body back to its top.
      const body = this.panel.querySelector<HTMLElement>('.hdp-body');
      const scrolled = body?.scrollTop ?? 0;
      style.maxHeight = '';
      const full = this.panel.offsetHeight;
      const below = vh - r.bottom - GAP - EDGE;
      const above = r.top - GAP - EDGE;
      if (what === 'side') {
        // Typeable field: strongly prefer BELOW, so the input stays on top with
        // the caret visible. Otherwise show as much of the panel as possible.
        const wanted = this.opt.keepAnchorVisible ? Math.min(full, MIN_TYPING_H) : full;
        this.placeAbove = below < wanted && above > below;
      }
      const room = this.placeAbove ? above : below;
      this.overlap = 0;
      // The panel never sticks out of the viewport: with too little room its
      // height is capped — the body scrolls inside, the tabs and the action bar
      // stay in reach. It keeps at least the height that shows the whole day grid
      // and, to get it, slides over the anchor.
      if (full > room) {
        const least = this.opt.keepAnchorVisible ? MIN_TYPING_H : Math.max(MIN_POPUP_H, this.gridHeight(body, full));
        const height = Math.min(full, Math.max(room, Math.min(least, vh - 2 * EDGE)));
        style.maxHeight = height + 'px';
        this.overlap = height - room;
      }
      const capped = style.maxHeight !== '';
      // The quick ranges stay in view beside the scrolling calendars: as tall as
      // what the body shows (see `.hdp-capped .hdp-presets` in the stylesheet).
      const pad = body && capped ? parseFloat(getComputedStyle(body).paddingTop) || 0 : 0;
      style.setProperty('--hdp-presets-h', body && capped ? `${body.clientHeight - 2 * pad}px` : '');
      style.setProperty('--hdp-presets-top', body && capped ? `${pad}px` : '');
      if (body) body.scrollTop = scrolled;
      this.showCalendarFirst(capped);
    }

    const height = this.panel.offsetHeight;
    const top = this.placeAbove
      ? r.top - GAP - height + this.overlap
      : r.bottom + GAP - this.overlap;
    // Line up with the edge where the field's text starts.
    const width = this.panel.offsetWidth;
    const rtl = getComputedStyle(anchor).direction === 'rtl';
    const left = Math.max(EDGE, Math.min(rtl ? r.right - width : r.left, vw - width - EDGE));
    style.position = 'fixed';
    style.top = top + 'px';
    style.left = left + 'px';
  }

  /** A popup too short for its content scrolls inside. It opens on the day grid:
   * the month above it and the time below it are one scroll away. */
  private showCalendarFirst(capped: boolean): void {
    this.panel.classList.toggle('hdp-capped', capped);
    const body = this.panel.querySelector<HTMLElement>('.hdp-body');
    if (!capped || !body || body === this.scrolledBody) return;
    this.scrolledBody = body;
    const [from, to] = this.gridEnds(body);
    if (!from || !to) return;
    const view = body.getBoundingClientRect();
    const top = from.getBoundingClientRect().top;
    const bottom = to.getBoundingClientRect().bottom;
    body.scrollTop += (top + bottom) / 2 - (view.top + view.bottom) / 2;
  }

  /** The body that was already scrolled to its calendar. */
  private scrolledBody: HTMLElement | null = null;

  /** Scroll a short popup down to the time control and move the focus there. */
  private scrollToTime(): void {
    const body = this.panel.querySelector<HTMLElement>('.hdp-body');
    const col = this.opt.mode === 'range' && this.lastFocusedCol === 'end' ? 1 : 0;
    const time = this.panel.querySelectorAll<HTMLElement>('.hdp-time, .hdp-clock')[col];
    if (!body || !time) return;
    body.scrollTop += time.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom + 12;
    time.querySelector<HTMLElement>(TAB_STOPS)?.focus({ preventScroll: true });
  }

  /** The panel height that shows the weekdays and the whole grid of one calendar
   * (measured while the panel has its full height). */
  private gridHeight(body: HTMLElement | null, full: number): number {
    const [from, to] = this.gridEnds(body);
    if (!body || !from || !to) return 0;
    const grid = to.getBoundingClientRect().bottom - from.getBoundingClientRect().top;
    return full - body.offsetHeight + grid + 16;
  }

  /** Where the grid of the first calendar starts (its weekdays row) and ends. */
  private gridEnds(body: HTMLElement | null): [Element | null, Element | null] {
    const cal = body?.querySelector('.hdp-cal');
    return [cal?.querySelector('.hdp-weekdays, .hdp-mygrid') ?? null, cal?.querySelector('.hdp-grid, .hdp-mygrid') ?? null];
  }
}

// ===== Built-in quick-range presets =====
// Day-based presets (today / yesterday / last N days) are calendar-agnostic.
// The month & year presets follow the ACTIVE calendar tab:
//  - "this month" is the FULL current month (day 1 → last day, Hebrew or civil);
//  - "this year" is a ROLLING window — from the same day one year back up to today;
//  - "last month" / "last year" are the FULL previous month / year — on the
//    Hebrew tab "last year" is 1 Tishrei → 29 Elul of the previous Hebrew year.

function startOfToday(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

/** Today's Hebrew date, one Hebrew year back (day clamped to the month). */
function hebSameDayLastYear(): Date {
  const t = startOfToday();
  const p = gregToHebParts(t);
  if (p.year - 1 < 1) return t;
  const m = sameHebMonthInYear(p.year - 1, p.month);
  return hebToGreg(p.year - 1, m.num, p.day) || t;
}

/** Full span of the current Hebrew month (day 1 → last day). */
function hebThisMonthSpan(): { start: ISODate; end: ISODate } {
  const p = gregToHebParts(startOfToday());
  const m = sameHebMonthInYear(p.year, p.month);
  const first = hebToGreg(p.year, m.num, 1) || startOfToday();
  return { start: toISO(first), end: toISO(addDays(first, m.days - 1)) };
}

/** Full span of the current civil month (1st → last day). */
function gregThisMonthSpan(): { start: ISODate; end: ISODate } {
  const t = startOfToday();
  return {
    start: toISO(new Date(t.getFullYear(), t.getMonth(), 1)),
    end: toISO(new Date(t.getFullYear(), t.getMonth() + 1, 0))
  };
}

function gregSameDayLastYear(): Date {
  const t = startOfToday();
  const y = t.getFullYear() - 1;
  const lastD = new Date(y, t.getMonth() + 1, 0).getDate();
  return new Date(y, t.getMonth(), Math.min(t.getDate(), lastD));
}

/** Full span of the previous Hebrew month. */
function hebLastMonthSpan(): { start: ISODate; end: ISODate } {
  const p = gregToHebParts(startOfToday());
  let year = p.year;
  let months = getMonthsForYear(year);
  let idx = months.findIndex((m) => m.num === p.month);
  if (idx < 0) idx = 0;
  idx -= 1;
  if (idx < 0) {
    year -= 1;
    months = getMonthsForYear(year);
    idx = months.length - 1;
  }
  const m = months[idx];
  return { start: toISO(m.firstGreg), end: toISO(addDays(m.firstGreg, m.days - 1)) };
}

/** Full span of the previous Hebrew year (1 Tishrei → 29 Elul). */
function hebLastYearSpan(): { start: ISODate; end: ISODate } {
  const year = gregToHebParts(startOfToday()).year - 1;
  const months = getMonthsForYear(year);
  const last = months[months.length - 1];
  return {
    start: toISO(months[0].firstGreg),
    end: toISO(addDays(last.firstGreg, last.days - 1))
  };
}

function gregLastMonthSpan(): { start: ISODate; end: ISODate } {
  const t = startOfToday();
  return {
    start: toISO(new Date(t.getFullYear(), t.getMonth() - 1, 1)),
    end: toISO(new Date(t.getFullYear(), t.getMonth(), 0))
  };
}

function gregLastYearSpan(): { start: ISODate; end: ISODate } {
  const y = startOfToday().getFullYear() - 1;
  return { start: toISO(new Date(y, 0, 1)), end: toISO(new Date(y, 11, 31)) };
}

function builtinPresets(L: PickerLabels): RangePreset[] {
  const rolling = (start: Date): { start: ISODate; end: ISODate } => ({
    start: toISO(start),
    end: toISO(startOfToday())
  });
  return [
    { label: L.presetToday, range: () => { const t = toISO(startOfToday()); return { start: t, end: t }; } },
    { label: L.presetYesterday, range: () => { const y = toISO(addDays(startOfToday(), -1)); return { start: y, end: y }; } },
    { label: L.presetLast7Days, range: () => rolling(addDays(startOfToday(), -6)) },
    { label: L.presetLast30Days, range: () => rolling(addDays(startOfToday(), -29)) },
    { label: L.presetThisMonth, range: (cal) => (cal === 'hebrew' ? hebThisMonthSpan() : gregThisMonthSpan()) },
    { label: L.presetLastMonth, range: (cal) => (cal === 'hebrew' ? hebLastMonthSpan() : gregLastMonthSpan()) },
    { label: L.presetThisYear, range: (cal) => rolling(cal === 'hebrew' ? hebSameDayLastYear() : gregSameDayLastYear()) },
    { label: L.presetLastYear, range: (cal) => (cal === 'hebrew' ? hebLastYearSpan() : gregLastYearSpan()) }
  ];
}

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}
function to24(displayHour: number, ampm: string): number {
  const base = displayHour % 12;
  return ampm === 'PM' ? base + 12 : base;
}
function sel(
  options: [string, number | string][],
  value: number | string,
  onChange: (v: number | string) => void
): HTMLSelectElement {
  const s = document.createElement('select');
  s.className = 'hdp-time-sel';
  options.forEach(([label, val]) => {
    const o = document.createElement('option');
    o.value = String(val);
    o.textContent = label;
    if (val === value) o.selected = true;
    s.appendChild(o);
  });
  s.onchange = (e) => {
    e.stopPropagation();
    const raw = (e.target as HTMLSelectElement).value;
    const num = Number(raw);
    onChange(isNaN(num) || raw === 'AM' || raw === 'PM' ? raw : num);
  };
  s.onclick = (e) => e.stopPropagation();
  return s;
}
function stepper(
  value: number,
  step: (delta: number) => void,
  setVal: (v: number) => void,
  min: number,
  max: number
): HTMLElement {
  const col = el('div', 'hdp-time-spin');
  const up = el('button', 'hdp-time-step');
  up.type = 'button';
  up.textContent = '\u25B2';
  up.onclick = (e) => { e.stopPropagation(); step(1); };
  const val = el('input', 'hdp-time-val');
  val.type = 'text';
  val.inputMode = 'numeric';
  val.value = pad2(value);
  val.onclick = (e) => e.stopPropagation();
  val.onchange = (e) => {
    e.stopPropagation();
    let n = parseInt((e.target as HTMLInputElement).value, 10);
    if (isNaN(n)) n = min;
    n = Math.max(min, Math.min(max, n));
    setVal(n);
  };
  const down = el('button', 'hdp-time-step');
  down.type = 'button';
  down.textContent = '\u25BC';
  down.onclick = (e) => { e.stopPropagation(); step(-1); };
  col.appendChild(up);
  col.appendChild(val);
  col.appendChild(down);
  return col;
}

function buildNativeTime(get: () => string, set: (t: string) => void, withSec = false): HTMLElement {
  const wrap = el('div', 'hdp-time hdp-time-native');
  const inp = el('input', 'hdp-time-input');
  inp.type = 'time';
  inp.step = withSec ? '1' : '60'; // step=1 makes the OS control expose seconds
  inp.value = formatTime(...parseTime(get()), withSec);
  inp.onclick = (e) => e.stopPropagation();
  inp.onchange = (e) => { e.stopPropagation(); if (inp.value) set(inp.value); };
  wrap.appendChild(inp);
  return wrap;
}

const CLOCK_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"' +
  ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/>' +
  '<path d="M12 7v5l3 2"/></svg>';

function btn(cls: string, text: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  b.onclick = (e) => {
    e.stopPropagation();
    onClick();
  };
  return b;
}
