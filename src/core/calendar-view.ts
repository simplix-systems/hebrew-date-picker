// calendar-view.ts - Renders a single Hebrew or Gregorian calendar grid into a
// host element and emits a pick. Used by DatePicker for both single and range.
import {
  gregToHebParts,
  hebToGreg,
  getMonthsForYear,
  sameHebMonthInYear,
  hebDayGematria,
  hebYearGematria,
  hebYearGematriaFull,
  hebFullString,
  hebMonthName,
  hebMonthNumber,
  parseHebYear
} from './hebrew';
import { isHebrewLocale } from './config';
import { el } from './dom';
import { getDayEvents } from './jewish-events';
import {
  toISO,
  parseISO,
  makeISO,
  splitDateTime,
  isOutOfRange,
  isBlocked,
  gregMonthNames,
  monthText,
  compareISO,
  addDays,
  MIN_DATE,
  clampToMin
} from './dates';
import type {
  CalendarType,
  Precision,
  PickerLabels,
  PickerOptions,
  ISODate,
  HebrewParts,
  JewishEvent
} from './types';

export interface CalendarViewOptions {
  type: CalendarType;
  precision: Precision;
  labels: PickerLabels;
  locale: string;
  /** How months are written. Default: names. */
  gregorianMonthFormat?: PickerOptions['gregorianMonthFormat'];
  hebrewMonthFormat?: PickerOptions['hebrewMonthFormat'];
  hebrewMonthNumbering?: PickerOptions['hebrewMonthNumbering'];
  monthLeadingZero?: boolean;
  highlightShabbat: boolean;
  highlightHolidays: boolean;
  showParasha: boolean;
  showTooltips: boolean;
  diaspora: boolean;
  min: ISODate | null;
  max: ISODate | null;
  disabledDates?: PickerOptions['disabledDates'];
  isDateDisabled?: PickerOptions['isDateDisabled'];
  /** Browse only: nothing can be picked. */
  readonly?: boolean;
  /** Selected date (ISO), or null when nothing is selected. */
  value: ISODate | null;
  /** Date to open on when there is no `value`. Default: today. */
  openOn?: ISODate | null;
  /** Show the leading/trailing days of the previous/next month (greyed, still
   * selectable). When off, those cells are blank and the grid uses only the
   * rows it needs (5, or 6 for months that overflow). */
  outsideDays?: boolean;
  /** Commit handler — receives ISO date. */
  onPick: (iso: ISODate) => void;
  /** The keyboard moved the selection without committing it. Receives ISO. */
  onChange?: (iso: ISODate) => void;
  /** Range endpoints to highlight across the grid (range mode). */
  rangeStart?: ISODate | null;
  rangeEnd?: ISODate | null;
  /** Double-click a day (range mode): collapse the range to that single day. */
  onDblPick?: (iso: ISODate) => void;
  /** Whether to mark the value's day as selected (false in range columns). */
  markSelected?: boolean;
  /** Range mode: hovering a day mid-pick (used by the picker to preview the
   * prospective range across BOTH calendars). Receives the hovered ISO. */
  onHover?: (iso: ISODate) => void;
  /** Range mode: the pointer left this calendar (picker clears/refreshes preview). */
  onHoverEnd?: () => void;
}

type GridView = null | 'months' | 'years';

/** How many years a year-grid block shows (fixed window). */
const YEAR_BLOCK = 20;
/** A year being typed in the years view is forgotten after this pause (ms). */
const TYPING_PAUSE = 1500;

const EVENT_TYPE_CLASS: Record<string, string> = {
  yomtov: 'hdp-evt-yomtov',
  cholhamoed: 'hdp-evt-cholhamoed',
  fast: 'hdp-evt-fast',
  minor: 'hdp-evt-minor',
  chanukah: 'hdp-evt-chanukah',
  roshchodesh: 'hdp-evt-roshchodesh',
  shabbat: 'hdp-evt-shabbat'
};

export class CalendarView {
  private root: HTMLElement;
  private opt: CalendarViewOptions;
  /** The day the view stands on. It decides the visible month and is where the
   * keyboard moves from — it is NOT the selection. Always move it via moveTo(). */
  private greg!: Date;
  private heb!: HebrewParts;
  /** The selected day (or the first day of the selected month / year). */
  private selected: ISODate | null;
  private gridView: GridView = null;
  /** Rows of the day grid shown last; the months / years grids keep its height. */
  private rows = 5;
  /** Last day-cell click, for manual double-click detection. */
  private lastClick: { iso: ISODate; t: number; jumps: boolean } | null = null;
  /** Years view: the year typed so far ("תשפז", "2027"). */
  private typed = '';
  private typedTimer: ReturnType<typeof setTimeout> | null = null;
  /** Years view: wheel movement not yet spent on a page, and when the last page turned. */
  private wheel = { sum: 0, at: 0 };

  constructor(root: HTMLElement, opt: CalendarViewOptions) {
    this.root = root;
    this.opt = opt;
    const value = parseISO(opt.value);
    this.selected = value ? toISO(value) : null;
    this.moveTo(value ?? this.clampToLimits(parseISO(opt.openOn) ?? new Date()));
    this.gridView = this.baseView();
    this.root.classList.add('hdp-cal');
    this.root.classList.add(opt.type === 'hebrew' ? 'hdp-cal-hebrew' : 'hdp-cal-greg');
    this.root.tabIndex = 0;
    this.root.addEventListener('keydown', this.onKey);
    this.root.addEventListener('mouseleave', this.onLeave);
    this.root.addEventListener('wheel', this.onWheel, { passive: false });
    this.render();
  }

  destroy(): void {
    this.root.removeEventListener('keydown', this.onKey);
    this.root.removeEventListener('mouseleave', this.onLeave);
    this.root.removeEventListener('wheel', this.onWheel);
    this.forgetTyped();
    this.root.innerHTML = '';
    hideTip();
  }

  /** The date under the cursor, at the view's precision. */
  getISO(): ISODate {
    const { precision, type } = this.opt;
    if (precision === 'day') return toISO(this.greg);
    return snapToPrecision(toISO(this.greg), precision, type);
  }

  /** Select a date and show it, or clear the selection (keeping the visible month). */
  setValue(iso: ISODate | null): void {
    const d = parseISO(iso);
    this.selected = d ? toISO(d) : null;
    if (d) {
      this.moveTo(d);
      this.gridView = this.baseView();
    }
    this.render();
  }

  /** Whether the day — or, at a coarser precision, its month / year — is selectable. */
  canPick(iso: ISODate): boolean {
    return isPickable(iso, this.opt);
  }

  /** The grid this picker picks from: days, or months / years at that precision. */
  private baseView(): GridView {
    return this.opt.precision === 'month' ? 'months' : this.opt.precision === 'year' ? 'years' : null;
  }

  focus(): void {
    this.root.focus({ preventScroll: true });
  }

  /** Handle a key as if it was pressed inside the grid (used by the input layer
   * while focus is still on the field). */
  pressKey(key: string, shiftKey = false): void {
    this.focus();
    this.root.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, cancelable: true }));
  }

  /** Change options in place, keeping the visible month and the selection. */
  update(options: Partial<CalendarViewOptions>): void {
    Object.assign(this.opt, options);
    this.render();
  }

  /** Update the highlighted range without changing the visible month. */
  setRange(start: ISODate | null, end: ISODate | null): void {
    this.opt.rangeStart = start;
    this.opt.rangeEnd = end;
    this.render();
  }

  /** Public: highlight the prospective range [a, b] on this calendar's cells
   * (used by the picker to mirror the hover preview across both calendars). */
  previewFrom(aIso: ISODate, bIso: ISODate): void {
    this.applyPreview(aIso, bIso);
  }

  /** Public: clear any hover preview, restoring the committed range highlight. */
  clearPreviewPublic(): void {
    this.clearPreview();
  }

  private onLeave = (): void => {
    if (this.opt.rangeStart && !this.opt.rangeEnd) {
      if (this.opt.onHoverEnd) this.opt.onHoverEnd();
      else this.clearPreview();
    }
  };

  private applyRange(cell: HTMLElement, iso: ISODate): void {
    const a = this.opt.rangeStart || '';
    const b = this.opt.rangeEnd || '';
    if (a && b) {
      const lo = compareISO(a, b) <= 0 ? a : b;
      const hi = lo === a ? b : a;
      if (iso === lo) cell.classList.add('is-range-start');
      if (iso === hi) cell.classList.add('is-range-end');
      if (iso === lo && iso === hi) cell.classList.add('is-range-single');
      if (compareISO(iso, lo) > 0 && compareISO(iso, hi) < 0) {
        cell.classList.add('is-in-range');
      }
    } else if (a && iso === a) {
      cell.classList.add('is-range-start');
    }
  }

  private applyPreview(aIso: ISODate, bIso: ISODate): void {
    const lo = compareISO(aIso, bIso) <= 0 ? aIso : bIso;
    const hi = lo === aIso ? bIso : aIso;
    this.root.querySelectorAll('.hdp-cell').forEach((cell) => {
      const ds = (cell as HTMLElement).dataset.iso;
      if (!ds) return;
      cell.classList.remove('is-in-range', 'is-range-end', 'is-range-start', 'is-range-single');
      if (ds === lo) cell.classList.add('is-range-start');
      if (ds === hi && hi !== lo) cell.classList.add('is-range-end');
      if (compareISO(ds, lo) > 0 && compareISO(ds, hi) < 0) cell.classList.add('is-in-range');
    });
  }

  private clearPreview(): void {
    this.root.querySelectorAll('.hdp-cell').forEach((cell) => {
      const ds = (cell as HTMLElement).dataset.iso;
      if (!ds) return;
      cell.classList.remove('is-in-range', 'is-range-end', 'is-range-start', 'is-range-single');
      this.applyRange(cell as HTMLElement, ds);
    });
  }

  // ===== Cursor & limits =====

  private moveTo(d: Date): void {
    this.greg = d;
    this.heb = { ...gregToHebParts(d) };
  }

  /** Mouse browsing: any month down to the calendar's floor can be looked at. */
  private browse(d: Date): void {
    this.moveTo(clampToMin(d));
    this.render();
  }

  /** Keyboard: the cursor never leaves [min, max]. */
  private step(d: Date): void {
    this.moveTo(this.clampToLimits(d));
    // Only a move at the picker's own precision selects something; stepping
    // through the months / years sub-views of a day picker is just browsing.
    // A blocked day can be walked over, but not selected.
    const selects = this.gridView === this.baseView() && this.opt.markSelected !== false && !this.opt.readonly;
    if (selects && this.canPick(toISO(this.greg))) {
      this.selected = this.getISO();
      this.render();
      if (this.opt.onChange) this.opt.onChange(this.selected);
    } else {
      this.render();
    }
  }

  private clampToLimits(d: Date): Date {
    const iso = toISO(d);
    const lo = splitDateTime(this.opt.min).date;
    const hi = splitDateTime(this.opt.max).date;
    if (lo && compareISO(iso, lo) < 0) return clampToMin(parseISO(lo)!);
    if (hi && compareISO(iso, hi) > 0) return clampToMin(parseISO(hi)!);
    return clampToMin(d);
  }

  /** Whether a month / year cell is closed: it can't be picked, or — when it only
   * leads to a finer view — it has no day inside [min, max]. */
  private isUnitDisabled(date: Date, unit: 'month' | 'year'): boolean {
    if (this.opt.precision === unit) return !this.canPick(toISO(date));
    return isOutOfRange(...this.span(date, unit), this.opt.min, this.opt.max);
  }

  private span(d: Date, unit: 'month' | 'year'): [ISODate, ISODate] {
    return unitSpan(d, unit, this.opt.type);
  }

  /** The cursor moved `n` months, keeping its day (clamped to the month). */
  private monthsAway(n: number): Date {
    if (this.opt.type === 'gregorian') {
      const total = this.greg.getFullYear() * 12 + this.greg.getMonth() + n;
      return makeGreg(Math.floor(total / 12), ((total % 12) + 12) % 12, this.greg.getDate());
    }
    let at = { year: this.heb.year, month: this.heb.month };
    for (let i = 0; i < Math.abs(n); i++) at = neighborHebMonth(at, n < 0 ? -1 : 1);
    return hebToGreg(at.year, at.month, this.heb.day)!;
  }

  /** The cursor moved `n` years, keeping its month and day (clamped). */
  private yearsAway(n: number): Date {
    if (this.opt.type === 'gregorian') {
      return makeGreg(this.greg.getFullYear() + n, this.greg.getMonth(), this.greg.getDate());
    }
    const year = Math.max(1, this.heb.year + n); // floor: Hebrew year 1
    return hebToGreg(year, sameHebMonthInYear(year, this.heb.month).num, this.heb.day)!;
  }

  private cursorYear(): number {
    return this.opt.type === 'gregorian' ? this.greg.getFullYear() : this.heb.year;
  }

  // ===== Day interaction =====

  private wireDay(cell: HTMLButtonElement, iso: ISODate): void {
    cell.dataset.iso = iso;
    this.applyRange(cell, iso);
    // Range hover preview: once a start is picked (and no end yet), hovering a
    // day shows the prospective range before the user clicks.
    cell.addEventListener('mouseenter', () => {
      if (this.opt.onDblPick && this.opt.rangeStart && !this.opt.rangeEnd) {
        // Let the picker coordinate the preview across BOTH calendars; fall back
        // to a local-only preview when used standalone.
        if (this.opt.onHover) this.opt.onHover(iso);
        else this.applyPreview(this.opt.rangeStart, iso);
      }
    });
    cell.addEventListener('mousedown', (e) => {
      // Keep focus on the calendar root (not the cell button) so the keyboard
      // handler keeps receiving keys after a mouse selection.
      e.preventDefault();
      this.focus();
    });
    // Double-click is detected manually (by date + timing) rather than via the
    // native `dblclick`, because a single click re-renders the grid and replaces
    // this element — which would stop the native dblclick from ever firing.
    cell.onclick = (e) => {
      e.stopPropagation();
      if (this.opt.readonly || !this.canPick(iso)) return;
      this.activate(iso, () => {
        this.moveTo(parseISO(iso)!);
        this.commit();
      }, cell.classList.contains('is-outside'));
    };
  }

  /** Run a day's single-click action, detecting a double-click (same day within
   * ~350ms) and dispatching onDblPick instead — robust across grid rebuilds. */
  private activate(iso: ISODate, single: () => void, jumps = false): void {
    const now = Date.now();
    const last = this.lastClick;
    // After a click on a day of the next / previous month the grid shows that
    // month, so the second click of a double-click lands on some other day.
    if (last && now - last.t < 350 && (last.iso === iso || last.jumps)) {
      this.lastClick = null;
      if (this.opt.onDblPick) {
        this.opt.onDblPick(last.iso);
        return;
      }
    }
    this.lastClick = { iso, t: now, jumps };
    single();
  }

  /** Pick what the cursor stands on, if it may be picked. */
  private commit(): void {
    if (this.opt.readonly || !this.canPick(toISO(this.greg))) return;
    const iso = this.getISO();
    this.selected = iso;
    this.render(); // reflect the new selection in the DOM immediately
    this.opt.onPick(iso);
  }

  // ===== Rendering =====
  private render(): void {
    // Preserve keyboard focus across grid rebuilds: if focus is currently on
    // the calendar root (or any cell inside it — e.g. right after a mouse
    // click), restore it to the root so arrow-key navigation keeps working.
    const active = (this.root.getRootNode() as Document | ShadowRoot).activeElement ?? null;
    const keepFocus = !!active && this.root.contains(active);
    // A rebuild destroys the cell the tooltip was anchored to — hide it so it
    // doesn't linger over a now-stale position (e.g. after keyboard nav).
    hideTip();
    this.root.innerHTML = '';
    if (this.gridView === 'months') this.renderMonths();
    else if (this.gridView === 'years') this.renderYears();
    else this.renderDays();
    this.renderPreview();
    this.fit();
    if (keepFocus) this.focus();
  }

  /** Text too long for its place gets a smaller font instead of being cut: a
   * month beside a long year in the header ("אדר ב׳" and "תתקצ״ט"), and long
   * years and months in their grids. Runs on every render; call it after the calendar
   * was added to the page. */
  fit(retry = true): void {
    if (typeof getComputedStyle === 'undefined') return;
    const pills = [...this.root.querySelectorAll<HTMLElement>('.hdp-title .hdp-pill')];
    const cells = [...this.root.querySelectorAll<HTMLElement>('.hdp-mycell')];
    const first = pills[0] ?? cells[0];
    if (!first) return;
    if (!first.clientWidth) {
      // not on the page yet: measure once it is
      if (retry && typeof requestAnimationFrame === 'function') requestAnimationFrame(() => this.fit(false));
      return;
    }
    const cut = (list: HTMLElement[]): boolean => list.some((e) => e.scrollWidth > e.clientWidth);
    const shrink = (list: HTMLElement[], tooLong = cut): void => {
      let size = parseFloat(getComputedStyle(list[0]).fontSize);
      while (tooLong(list) && size > 10) {
        size -= 0.5;
        list.forEach((e) => { e.style.fontSize = `${size}px`; });
      }
    };
    if (pills.length && cut(pills)) {
      const height = pills[0].offsetHeight;
      pills.forEach((p) => {
        p.style.minHeight = `${height}px`; // the row keeps its height
        p.style.paddingInline = '3px';
      });
      pills[0].parentElement!.style.gap = '2px';
      shrink(pills);
    }
    // A month / year cell shows all of its text, so it is measured — with some air around it.
    const textWidth = (e: HTMLElement): number => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return range.getBoundingClientRect().width;
    };
    if (cells.length) shrink(cells, (list) => list.some((e) => textWidth(e) > e.clientWidth - 8));
  }

  private makeHeader(
    titleNodes: HTMLElement[],
    onPrev: () => void,
    onNext: () => void,
    prevTip: string,
    nextTip: string,
    yearNav?: { onPrev: () => void; onNext: () => void; prevTip: string; nextTip: string }
  ): void {
    const head = el('div', 'hdp-head');
    const navBtn = (cls: string, html: string, tip: string, fn: () => void): HTMLButtonElement => {
      const b = el('button', cls) as HTMLButtonElement;
      b.type = 'button';
      b.innerHTML = html;
      b.setAttribute('aria-label', tip);
      if (this.opt.showTooltips) b.title = tip;
      b.onclick = (e) => { e.stopPropagation(); fn(); };
      return b;
    };
    // Outer year-jump (« ») then inner month nav (‹ ›); the title sits between.
    if (yearNav) head.appendChild(navBtn('hdp-nav hdp-nav-year', '&#171;', yearNav.prevTip, yearNav.onPrev));
    head.appendChild(navBtn('hdp-nav', '&#8249;', prevTip, onPrev));
    const title = el('div', 'hdp-title');
    titleNodes.forEach((n) => title.appendChild(n));
    head.appendChild(title);
    head.appendChild(navBtn('hdp-nav', '&#8250;', nextTip, onNext));
    if (yearNav) head.appendChild(navBtn('hdp-nav hdp-nav-year', '&#187;', yearNav.nextTip, yearNav.onNext));
    this.root.appendChild(head);
  }

  private pill(text: string, tip: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', 'hdp-pill') as HTMLButtonElement;
    b.type = 'button';
    b.textContent = text;
    if (this.opt.showTooltips) b.title = tip;
    b.onclick = (e) => { e.stopPropagation(); onClick(); };
    return b;
  }

  private showGrid(view: GridView): void {
    this.gridView = view;
    this.forgetTyped();
    this.render();
  }

  private yearText(y: number): string {
    return this.opt.type === 'gregorian' ? String(y) : hebYearGematria(y);
  }

  /** The month of `d` in a calendar, written as the options ask. */
  private monthText(d: Date, type: CalendarType = this.opt.type): string {
    const { locale, gregorianMonthFormat, hebrewMonthFormat, hebrewMonthNumbering, monthLeadingZero } = this.opt;
    if (type === 'gregorian') return gregMonthNames(locale, gregorianMonthFormat, monthLeadingZero)[d.getMonth()];
    const n = hebMonthNumber(d, hebrewMonthNumbering);
    return monthText(n, hebMonthName(d, locale), hebrewMonthFormat, monthLeadingZero);
  }

  /** A month shown by its number says its full name to screen readers — and on
   * hover, where the button has no other tooltip. */
  private nameMonth(b: HTMLButtonElement, d: Date): void {
    const { type, locale, gregorianMonthFormat, hebrewMonthFormat, hebrewMonthNumbering } = this.opt;
    const greg = type === 'gregorian';
    if (((greg ? gregorianMonthFormat : hebrewMonthFormat) ?? 'name') === 'name') return;
    const name = greg ? gregMonthNames(locale)[d.getMonth()] : hebMonthName(d, locale);
    const n = greg ? d.getMonth() + 1 : hebMonthNumber(d, hebrewMonthNumbering);
    b.setAttribute('aria-label', monthText(n, name, 'number-name', this.opt.monthLeadingZero));
    if (this.opt.showTooltips && !b.title) b.title = name;
  }

  /** A Gregorian month and its year: "February 2026", "02/2026", "02 Feb 2026". */
  private gregMonthYear(d: Date): string {
    const sep = this.opt.gregorianMonthFormat === 'number' ? '/' : ' ';
    return this.monthText(d, 'gregorian') + sep + d.getFullYear();
  }

  private yearPill(): HTMLButtonElement {
    return this.pill(this.yearText(this.cursorYear()), this.opt.labels.pickYear, () => this.showGrid('years'));
  }

  private weekdayRow(): void {
    const wk = el('div', 'hdp-weekdays');
    this.opt.labels.weekdays.forEach((w) => {
      const c = el('div', 'hdp-wd');
      c.textContent = w;
      wk.appendChild(c);
    });
    this.root.appendChild(wk);
  }

  private decorateDayCell(cell: HTMLButtonElement, date: Date): void {
    if (date.getDay() === 6 && this.opt.highlightShabbat) {
      cell.classList.add('hdp-shabbat');
    }
    if (this.opt.highlightHolidays || this.opt.showParasha) {
      const events = getDayEvents(date, { diaspora: this.opt.diaspora });
      const display: JewishEvent[] = [];
      for (const ev of events) {
        if (ev.type === 'shabbat') {
          if (this.opt.showParasha) display.push(ev);
        } else if (this.opt.highlightHolidays) {
          display.push(ev);
          cell.classList.add('hdp-holiday');
          const typeClass = EVENT_TYPE_CLASS[ev.type];
          if (typeClass) cell.classList.add(typeClass);
        }
      }
      if (display.length) {
        attachTip(cell, display);
      }
      // small dot marker if any holiday/rosh chodesh present
      if (this.opt.highlightHolidays && events.some((e) => e.type !== 'shabbat')) {
        const dot = el('span', 'hdp-dot');
        cell.appendChild(dot);
      }
    }
  }

  // ----- Day grid -----
  private renderDays(): void {
    const L = this.opt.labels;
    const greg = this.opt.type === 'gregorian';
    const prevYear = this.cursorYear() - 1;
    // Hebrew neighbors vary with the year's length, so their tooltips name the target.
    const named = (label: string, name: string): string => (greg ? label : `${label} - ${name}`);
    const monthTip = (label: string, d: Date): string => named(label, hebMonthName(d, this.opt.locale));
    const month = this.pill(this.monthText(this.greg), L.pickMonth, () => this.showGrid('months'));
    this.nameMonth(month, this.greg);

    this.makeHeader(
      [month, this.yearPill()],
      () => this.browse(this.monthsAway(-1)),
      () => this.browse(this.monthsAway(1)),
      `${monthTip(L.prevMonth, this.monthsAway(-1))} (PgUp)`,
      `${monthTip(L.nextMonth, this.monthsAway(1))} (PgDn)`,
      {
        onPrev: () => this.browse(this.yearsAway(-1)),
        onNext: () => this.browse(this.yearsAway(1)),
        prevTip: `${named(L.jumpPrevYear, this.yearText(prevYear))} (Shift+PgUp)`,
        nextTip: `${named(L.jumpNextYear, this.yearText(prevYear + 2))} (Shift+PgDn)`
      }
    );

    // The other calendar's span of the visible month
    const [firstISO, lastISO] = this.span(this.greg, 'month');
    const first = parseISO(firstISO)!;
    const last = parseISO(lastISO)!;
    const sub = el('div', 'hdp-sub');
    sub.textContent = greg ? this.gregHebSubtitle(first, last) : this.hebGregSubtitle(first, last);
    this.root.appendChild(sub);

    this.weekdayRow();

    const grid = el('div', 'hdp-grid');
    const lead = first.getDay();
    const monthDays = greg ? last.getDate() : gregToHebParts(last).day;
    const total = Math.ceil((lead + monthDays) / 7) * 7;
    this.rows = Math.max(5, total / 7);
    const todayISO = toISO(new Date());
    const cursorISO = toISO(this.greg);
    for (let i = 0; i < total; i++) {
      const offset = i - lead; // days from the 1st of the month
      const inMonth = offset >= 0 && offset < monthDays;
      if (!inMonth && !this.opt.outsideDays) {
        grid.appendChild(el('div', 'hdp-cell is-blank'));
        continue;
      }
      const date = addDays(first, offset);
      const iso = toISO(date);
      const cell = el('button', 'hdp-cell') as HTMLButtonElement;
      cell.type = 'button';
      cell.tabIndex = -1; // one Tab stop per calendar; the arrows move inside it
      if (!inMonth) cell.classList.add('is-outside');
      if (inMonth && this.opt.markSelected !== false && iso === this.selected) cell.classList.add('is-selected');
      if (iso === cursorISO) cell.classList.add('is-cursor');
      if (iso === todayISO) cell.classList.add('is-today');
      if (!this.canPick(iso)) {
        cell.classList.add('is-disabled');
        cell.setAttribute('aria-disabled', 'true');
      }
      const gematria = hebDayGematria(gregToHebParts(date).day);
      cell.innerHTML = greg
        ? `<span class="hdp-num">${date.getDate()}</span><span class="hdp-gem-sm">${gematria}</span>`
        : `<span class="hdp-gem">${gematria}</span><span class="hdp-num">${date.getDate()}</span>`;
      this.decorateDayCell(cell, date);
      this.wireDay(cell, iso);
      grid.appendChild(cell);
    }
    this.root.appendChild(grid);
  }

  private gregHebSubtitle(first: Date, last: Date): string {
    const start = gregToHebParts(first);
    const end = gregToHebParts(last);
    const name = (d: Date): string => this.monthText(d, 'hebrew');
    // Subtitle shows the full year with the millennium prefix, e.g. ה׳תשפ״ו
    // (the pills/headers keep the short form).
    if (start.year === end.year && start.month === end.month) {
      return `${name(first)} ${hebYearGematriaFull(start.year)}`;
    }
    const from = start.year === end.year ? '' : ` ${hebYearGematriaFull(start.year)}`;
    return `${name(first)}${from} – ${name(last)} ${hebYearGematriaFull(end.year)}`;
  }

  private hebGregSubtitle(first: Date, last: Date): string {
    const sameYear = first.getFullYear() === last.getFullYear();
    if (sameYear && first.getMonth() === last.getMonth()) return this.gregMonthYear(first);
    // A bare number keeps its year ("02/2026 – 03/2026"), a name can share it.
    const shared = sameYear && this.opt.gregorianMonthFormat !== 'number';
    const from = shared ? this.monthText(first, 'gregorian') : this.gregMonthYear(first);
    return `${from} – ${this.gregMonthYear(last)}`;
  }

  // ----- Months / years grids -----

  /** One cell of the months / years grid. Picks at the picker's own precision,
   * otherwise opens the next, finer view. */
  private unitCell(text: string, date: Date | null, unit: 'month' | 'year', disabled: boolean): HTMLButtonElement {
    const isPick = this.opt.precision === unit;
    // A pick grid marks the selection; a drill-down grid marks where we are.
    // (a range column marks the range's ends instead, in applyUnitRange)
    const marked = !isPick ? this.greg : this.opt.markSelected !== false ? parseISO(this.selected) : null;
    const c = el('button', 'hdp-mycell') as HTMLButtonElement;
    c.type = 'button';
    c.tabIndex = -1;
    c.textContent = text;
    if (date && marked && this.sameUnit(marked, date, unit)) c.classList.add('is-selected');
    if (date && isPick) this.applyUnitRange(c, date, unit);
    if (date && this.sameUnit(this.greg, date, unit)) c.classList.add('is-cursor');
    if (!date || disabled) {
      c.classList.add('is-disabled');
      c.disabled = true;
      return c;
    }
    c.onclick = (e) => {
      e.stopPropagation();
      this.moveTo(clampToMin(date));
      if (isPick) this.commit();
      else this.showGrid(unit === 'year' ? 'months' : null);
    };
    return c;
  }

  /** Range mode at month / year precision: mark the endpoints and what's between. */
  private applyUnitRange(cell: HTMLElement, date: Date, unit: 'month' | 'year'): void {
    const [a, b] = [parseISO(this.opt.rangeStart), parseISO(this.opt.rangeEnd)];
    if (!a) return;
    if (this.sameUnit(a, date, unit) || (b && this.sameUnit(b, date, unit))) cell.classList.add('is-selected');
    else if (b && date > a && date < b) cell.classList.add('is-in-range');
  }

  private sameUnit(a: Date, b: Date, unit: 'month' | 'year'): boolean {
    if (this.opt.type === 'gregorian') {
      return a.getFullYear() === b.getFullYear() && (unit === 'year' || a.getMonth() === b.getMonth());
    }
    const x = gregToHebParts(a);
    const y = gregToHebParts(b);
    return x.year === y.year && (unit === 'year' || x.month === y.month);
  }

  private renderMonths(): void {
    const L = this.opt.labels;
    const greg = this.opt.type === 'gregorian';
    const year = this.cursorYear();
    const yearTip = (label: string, y: number): string => (greg ? label : `${label} - ${hebYearGematria(y)}`);
    this.makeHeader(
      [this.yearPill()],
      () => this.browse(this.yearsAway(-1)),
      () => this.browse(this.yearsAway(1)),
      `${yearTip(L.prevYear, year - 1)} (PgUp)`,
      `${yearTip(L.nextYear, year + 1)} (PgDn)`
    );
    const grid = el('div', 'hdp-mygrid hdp-mygrid-m');
    grid.style.setProperty('--hdp-rows', String(this.rows));
    const dates = greg
      ? Array.from({ length: 12 }, (_, i) => makeGreg(year, i, this.greg.getDate()))
      : getMonthsForYear(year).map((m) => hebToGreg(year, m.num, this.heb.day)!);
    dates.forEach((date) => {
      const cell = this.unitCell(this.monthText(date), date, 'month', this.isUnitDisabled(date, 'month'));
      this.nameMonth(cell, date);
      grid.appendChild(cell);
    });
    this.root.appendChild(grid);
  }

  private renderYears(): void {
    const greg = this.opt.type === 'gregorian';
    const start = this.blockStart();
    const text = (y: number): string => (greg ? String(y) : hebYearGematriaFull(Math.max(1, y)));
    const label = el('div', 'hdp-title-text');
    // Hebrew years take the full form with the millennium letter (ה׳תשפ״ו, …) so
    // it's always clear which millennium the visible block belongs to.
    label.textContent = `${text(start)} – ${text(start + YEAR_BLOCK - 1)}`;
    this.makeHeader(
      [label],
      () => this.pageYears(-1, (d) => this.browse(d)),
      () => this.pageYears(1, (d) => this.browse(d)),
      'PgUp',
      'PgDn'
    );
    const grid = el('div', 'hdp-mygrid hdp-mygrid-y');
    grid.style.setProperty('--hdp-rows', String(this.rows));
    const limited = this.opt.precision === 'year' || !!(this.opt.min || this.opt.max);
    for (let y = start; y < start + YEAR_BLOCK; y++) {
      // years before the Hebrew epoch are visible but not selectable
      const date = y < this.firstYear() ? null : this.yearsAway(y - this.cursorYear());
      const disabled = !date || (limited && this.isUnitDisabled(date, 'year'));
      grid.appendChild(this.unitCell(this.yearText(y), date, 'year', disabled));
    }
    if (this.typed) {
      // what was typed so far, over the grid — a short popup may hide the header
      const typed = el('div', 'hdp-typed');
      typed.setAttribute('aria-live', 'polite');
      typed.textContent = this.typed;
      grid.appendChild(typed);
    }
    this.root.appendChild(grid);
  }

  /** Start year of the 20-year block the cursor is in (aligned to YEAR_BLOCK). */
  private blockStart(): number {
    return Math.floor(this.cursorYear() / YEAR_BLOCK) * YEAR_BLOCK;
  }

  /** Page a whole 20-year block, never past the one holding the Hebrew epoch. */
  private pageYears(dir: number, move: (d: Date) => void): void {
    if (this.blockStart() + dir * YEAR_BLOCK + YEAR_BLOCK - 1 < this.firstYear()) return;
    move(this.yearsAway(dir * YEAR_BLOCK));
  }

  /** The year of the Hebrew epoch — the picker's hard floor. */
  private firstYear(): number {
    return this.opt.type === 'gregorian' ? MIN_DATE.getFullYear() : 1;
  }

  // ===== Preview =====

  /** The other calendar's equivalent of the selection, at the picker's precision:
   * a full day, month + year, or just the year. */
  private renderPreview(): void {
    const { precision, type, locale, labels } = this.opt;
    const node = el('div', 'hdp-preview');
    let date: Date | null = this.greg;
    if (this.opt.markSelected !== false) {
      date = parseISO(this.selected);
      // A month / year stores its first day; the cursor inside it says more.
      if (date && precision !== 'day' && this.sameUnit(date, this.greg, precision)) date = this.greg;
    }
    let text = '—';
    if (date && type === 'gregorian') {
      if (precision === 'year') text = hebYearGematriaFull(gregToHebParts(date).year);
      else if (precision === 'month') text = `${this.monthText(date, 'hebrew')} ${hebYearGematria(gregToHebParts(date).year)}`;
      else text = hebFullString(date, locale);
    } else if (date) {
      if (precision === 'year') text = String(date.getFullYear());
      else if (precision === 'month') {
        text = (this.opt.gregorianMonthFormat ?? 'name') === 'name'
          ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date)
          : this.gregMonthYear(date);
      } else {
        // Outside Hebrew the month is spelled out: "6/10/2026" is June or October,
        // depending on the reader.
        const spelled = { day: 'numeric', month: 'short', year: 'numeric' } as const;
        text = date.toLocaleDateString(locale, isHebrewLocale(locale) ? undefined : spelled);
      }
    }
    node.textContent = `${type === 'gregorian' ? labels.hebrewPreview : labels.gregorianPreview}: ${text}`;
    this.root.appendChild(node);
  }

  // ===== Keyboard =====
  private onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Enter') {
      // On a header button Enter presses that button.
      if (e.target !== this.root) return;
      e.preventDefault();
      // In a drill-down view, Enter goes one level deeper instead of committing.
      if (this.gridView === 'years' && this.opt.precision !== 'year') this.showGrid('months');
      else if (this.gridView === 'months' && this.opt.precision === 'day') this.showGrid(null);
      else this.commit();
      return;
    }
    if (this.gridView === 'years' && !e.ctrlKey && !e.metaKey && !e.altKey && this.typeYear(e.key)) {
      e.preventDefault();
      return;
    }
    const move = this.keyTarget(e);
    if (!move) return;
    e.preventDefault();
    move();
  };

  /**
   * Years view: typing a year goes to it — four digits ("2027"; on the Hebrew
   * calendar "5787"), or Hebrew letters ("תשפז"), read in the millennium on
   * screen unless the thousands are typed too ("התשפז"). What was typed shows
   * over the grid; Backspace removes a character and a pause starts over.
   * Returns whether the key was taken.
   */
  private typeYear(key: string): boolean {
    const digit = /^\d$/.test(key);
    const letter = /^[א-ת]$/.test(key) && this.opt.type === 'hebrew';
    if (key === 'Backspace' && this.typed) this.typed = this.typed.slice(0, -1);
    else if (digit || letter) {
      // digits and letters don't mix, and a fifth digit starts a new year
      const mixed = !!this.typed && /\d/.test(this.typed) !== digit;
      this.typed = (mixed || (digit && this.typed.length >= 4) ? '' : this.typed) + key;
    } else return false;

    if (this.typedTimer !== null) clearTimeout(this.typedTimer);
    this.typedTimer = setTimeout(() => {
      this.forgetTyped();
      if (this.gridView === 'years' && this.root.isConnected) this.render();
    }, TYPING_PAUSE);

    const letters = parseHebYear(this.typed);
    let year: number | null = null;
    if (/^\d{4}$/.test(this.typed)) year = Number(this.typed);
    else if (letters) year = letters.full ? letters.year : Math.floor(this.cursorYear() / 1000) * 1000 + letters.year;
    if (year === null) this.render();
    else this.step(this.yearsAway(Math.max(this.firstYear(), year) - this.cursorYear()));
    return true;
  }

  private forgetTyped(): void {
    this.typed = '';
    if (this.typedTimer !== null) clearTimeout(this.typedTimer);
    this.typedTimer = null;
  }

  /** Years view: the wheel turns the pages — a notch (or a short swipe on a
   * trackpad) is one block of years. */
  private onWheel = (e: WheelEvent): void => {
    if (this.gridView !== 'years' || e.ctrlKey || !e.deltaY) return;
    e.preventDefault(); // the years turn; the popup and the page stay where they are
    const now = Date.now();
    if (now - this.wheel.at < 160) return; // the tail of the same movement
    // lines and pages (deltaMode 1 / 2) as pixels
    this.wheel.sum += e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1);
    if (Math.abs(this.wheel.sum) < 60) return;
    const dir = this.wheel.sum > 0 ? 1 : -1;
    this.wheel = { sum: 0, at: now };
    this.pageYears(dir, (d) => this.browse(d));
  };

  /** What a navigation key does in the current view, or null for other keys. */
  private keyTarget(e: KeyboardEvent): (() => void) | null {
    // ←/→ follow the reading direction: in RTL the next day is on the left.
    const next = this.isRTL() ? 'ArrowLeft' : 'ArrowRight';
    const prev = this.isRTL() ? 'ArrowRight' : 'ArrowLeft';
    const page = e.key === 'PageUp' ? -1 : 1;
    const to = (d: Date) => () => this.step(d);

    if (this.gridView === 'years') {
      const start = this.blockStart();
      const move = (n: number) => to(this.yearsAway(n));
      switch (e.key) {
        case prev: return move(-1);
        case next: return move(1);
        case 'ArrowUp': return move(-4); // 4 columns
        case 'ArrowDown': return move(4);
        case 'Home': return move(start - this.cursorYear());
        case 'End': return move(start + YEAR_BLOCK - 1 - this.cursorYear());
        case 'PageUp':
        case 'PageDown': return () => this.pageYears(page, (d) => this.step(d));
      }
      return null;
    }

    if (this.gridView === 'months') {
      const count = this.opt.type === 'gregorian' ? 12 : getMonthsForYear(this.heb.year).length;
      const index = this.opt.type === 'gregorian'
        ? this.greg.getMonth()
        : getMonthsForYear(this.heb.year).findIndex((m) => m.num === this.heb.month);
      switch (e.key) {
        case prev: return to(this.monthsAway(-1));
        case next: return to(this.monthsAway(1));
        case 'ArrowUp': return to(this.monthsAway(-3)); // 3 columns
        case 'ArrowDown': return to(this.monthsAway(3));
        case 'Home': return to(this.monthsAway(-index));
        case 'End': return to(this.monthsAway(count - 1 - index));
        case 'PageUp':
        case 'PageDown': return to(this.yearsAway(page));
      }
      return null;
    }

    const days = (n: number) => to(addDays(this.greg, n));
    switch (e.key) {
      case prev: return days(-1);
      case next: return days(1);
      case 'ArrowUp': return days(-7);
      case 'ArrowDown': return days(7);
      case 'Home': return to(parseISO(this.span(this.greg, 'month')[0])!);
      case 'End': return to(parseISO(this.span(this.greg, 'month')[1])!);
      case 'PageUp':
      case 'PageDown': return to(e.shiftKey ? this.yearsAway(page) : this.monthsAway(page));
    }
    return null;
  }

  private isRTL(): boolean {
    const dir = (this.root.closest('[dir]') as HTMLElement | null)?.dir;
    return (dir || getComputedStyle(this.root).direction) !== 'ltr';
  }
}

/** First and last day of the month / year that contains `d`, in a calendar. */
export function unitSpan(d: Date, unit: 'month' | 'year', type: CalendarType): [ISODate, ISODate] {
  if (type === 'gregorian') {
    const y = d.getFullYear();
    if (unit === 'year') return [makeISO(y, 1, 1), makeISO(y, 12, 31)];
    const m = d.getMonth();
    return [makeISO(y, m + 1, 1), toISO(makeGreg(y, m, 31))];
  }
  const p = gregToHebParts(d);
  const months = getMonthsForYear(p.year);
  const from = unit === 'year' ? months[0] : months.find((m) => m.num === p.month)!;
  const to = unit === 'year' ? months[months.length - 1] : from;
  return [toISO(from.firstGreg), toISO(hebToGreg(p.year, to.num, to.days))];
}

/** Whether a day may be picked: it — or, at a coarser precision, some day of its
 * month / year — lies inside [min, max], and the app doesn't block it. */
export function isPickable(
  iso: ISODate,
  opt: { precision: Precision; type: CalendarType } & Pick<
    PickerOptions,
    'min' | 'max' | 'disabledDates' | 'isDateDisabled'
  >
): boolean {
  const d = parseISO(iso);
  if (!d) return false;
  const [first, last] = opt.precision === 'day' ? [iso, iso] : unitSpan(d, opt.precision, opt.type);
  return !isOutOfRange(first, last, opt.min, opt.max) && !isBlocked(first, last, opt);
}

/** Snap a date to what a picker of this precision stores: the first day of its
 * month / year in the given calendar (a day stays itself). */
export function snapToPrecision(iso: ISODate, precision: Precision, type: CalendarType): ISODate {
  const d = parseISO(iso);
  return !d || precision === 'day' ? iso : unitSpan(d, precision, type)[0];
}

/** The Hebrew month before / after, stopping at Tishrei of year 1. */
function neighborHebMonth(at: { year: number; month: string }, dir: 1 | -1): { year: number; month: string } {
  const list = getMonthsForYear(at.year);
  const idx = list.findIndex((m) => m.num === at.month) + dir;
  if (idx >= list.length) return { year: at.year + 1, month: getMonthsForYear(at.year + 1)[0].num };
  if (idx >= 0) return { year: at.year, month: list[idx].num };
  if (at.year <= 1) return at;
  const prev = getMonthsForYear(at.year - 1);
  return { year: at.year - 1, month: prev[prev.length - 1].num };
}

// ===== styled hover tooltip (replaces native title for day events) =====
let tipEl: HTMLElement | null = null;
function ensureTip(cell: HTMLElement): HTMLElement {
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'hdp-tip';
    tipEl.setAttribute('role', 'tooltip');
  }
  // A modal dialog / popover paints above everything in <body>, so the tip has to
  // live inside it.
  const host = cell.closest('[popover], dialog') ?? document.body;
  if (tipEl.parentElement !== host) host.appendChild(tipEl);
  // One above its own popup, whatever z-index that has.
  tipEl.style.setProperty('--hdp-z-index', getComputedStyle(cell).getPropertyValue('--hdp-z-index'));
  return tipEl;
}
/** Hide the shared tooltip (e.g. on grid rebuild / keyboard navigation). */
export function hideTip(): void {
  if (tipEl) tipEl.classList.remove('is-visible');
}
/** Remove the shared tooltip from the DOM entirely (on picker close/destroy). */
export function removeTip(): void {
  if (tipEl) {
    tipEl.remove();
    tipEl = null;
  }
}
function attachTip(cell: HTMLElement, events: JewishEvent[]): void {
  const show = () => {
    const tip = ensureTip(cell);
    tip.innerHTML = '';
    events.forEach((e) => {
      const row = document.createElement('div');
      row.className = 'hdp-tip-row hdp-tip-' + e.type;
      // Holiday rows get a colored dot; the parasha (shabbat) row is text-only.
      if (e.type !== 'shabbat') {
        const dot = document.createElement('span');
        dot.className = 'hdp-tip-dot';
        row.appendChild(dot);
      }
      const txt = document.createElement('span');
      txt.textContent = e.name;
      row.appendChild(txt);
      tip.appendChild(row);
    });
    tip.classList.add('is-visible');
    const r = cell.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    let top = r.top - tr.height - 8;
    if (top < 4) top = r.bottom + 8;
    let left = r.left + r.width / 2 - tr.width / 2;
    left = Math.max(6, Math.min(left, window.innerWidth - tr.width - 6));
    tip.style.top = top + 'px';
    tip.style.left = left + 'px';
  };
  // The pointer only: a day cell never takes the focus (the grid itself does).
  cell.addEventListener('mouseenter', show);
  cell.addEventListener('mouseleave', hideTip);
}

function isLeapGreg(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
/** Build a local Date safely for ANY year (incl. 0–99 and negative/BCE years),
 * clamping the day to the target month's length. */
function makeGreg(y: number, m: number, day: number): Date {
  const lengths = [31, isLeapGreg(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  // Construct in a leap year so Feb 29 survives, then stamp the real year.
  const d = new Date(2000, m, Math.min(day, lengths[m]));
  d.setFullYear(y);
  return d;
}
