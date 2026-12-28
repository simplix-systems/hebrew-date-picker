// time-clock.ts - A Material-style analog clock time picker (the 'clock' time
// style). Pick the hour on the dial, then the minute, with an AM/PM toggle for
// 12-hour mode and an inner ring for 13–24 in 24-hour mode.
//
// Every value can be picked exactly: press or drag anywhere on the dial (the
// value is read from the pointer's angle), use the arrow keys on the dial, or
// the −/+ stepper below it. The numbers on the minute dial are only guides at
// the 5-minute positions.
import { el, rebuildKeepingFocus } from './dom';
import { formatTime, pad2, parseTime } from './dates';
import type { PickerLabels } from './types';

const NS = 'http://www.w3.org/2000/svg';

function svg(tag: string, attrs: Record<string, string | number>): SVGElement {
  const e = document.createElementNS(NS, tag) as SVGElement;
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  return e;
}

export interface ClockParams {
  is12: boolean;
  /** Also pick seconds (get/set strings are "HH:mm:ss"). */
  seconds?: boolean;
  labels: Pick<PickerLabels, 'hour' | 'minute' | 'second'>;
  get: () => string; // "HH:mm" or "HH:mm:ss" (24h internally)
  set: (t: string) => void; // receives the same shape it was given
}

type Unit = 'hours' | 'minutes' | 'seconds';

const SIZE = 220;
const C = SIZE / 2;
const R_OUTER = 90;
const R_INNER = 58;
/** Radius of the selector: the filled circle at the end of the hand. */
const R_SEL = 16;

/** Numbers the clocks, for the id of each one's clip path. */
let clocks = 0;

/** A point on the dial: `angle` in degrees, 0 = 12 o'clock, clockwise. */
function point(angle: number, radius: number): [number, number] {
  const rad = ((angle - 90) * Math.PI) / 180;
  return [C + radius * Math.cos(rad), C + radius * Math.sin(rad)];
}

export function buildClockTime(p: ClockParams): HTMLElement {
  const wrap = el('div', 'hdp-clock');
  const withSec = !!p.seconds;
  const clipId = `hdp-clock-clip-${++clocks}`;
  let mode: Unit = 'hours';

  const read = (): [number, number, number] => parseTime(p.get());
  /** The value of the unit being picked. */
  const current = (): number => read()[mode === 'hours' ? 0 : mode === 'minutes' ? 1 : 2];
  const setUnit = (v: number): void => {
    const t = read();
    if (v === current()) return;
    t[mode === 'hours' ? 0 : mode === 'minutes' ? 1 : 2] = v;
    p.set(formatTime(t[0], t[1], t[2], withSec));
    render();
  };
  const show = (unit: Unit): void => {
    mode = unit;
    render();
  };
  /** After the hour comes the minute, then (with seconds) the second. */
  const advance = (): void => {
    if (mode === 'hours') show('minutes');
    else if (mode === 'minutes' && withSec) show('seconds');
  };
  const unitLabel = (unit: Unit = mode): string =>
    unit === 'hours' ? p.labels.hour : unit === 'minutes' ? p.labels.minute : p.labels.second;
  /** A dial position 1–12 as an hour of the day, on the half of the day in use. */
  const hourAt = (pos: number, inner: boolean): number => {
    if (p.is12) return (pos % 12) + (read()[0] >= 12 ? 12 : 0);
    return inner ? (pos === 12 ? 0 : pos + 12) : pos;
  };

  /** The value under the pointer. Without a layout (a scripted click), the value
   * of the number that was clicked. */
  const valueAt = (e: MouseEvent): number | null => {
    const rect = wrap.querySelector('.hdp-clock-dial')?.getBoundingClientRect();
    if (!rect || !rect.width) {
      const mark = (e.target as Element | null)?.closest?.('[data-v]');
      return mark ? Number(mark.getAttribute('data-v')) : null;
    }
    const scale = SIZE / rect.width;
    const x = (e.clientX - rect.left) * scale - C;
    const y = (e.clientY - rect.top) * scale - C;
    const angle = ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360; // 0 = top, clockwise
    if (mode !== 'hours') return Math.round(angle / 6) % 60;
    return hourAt(Math.round(angle / 30) % 12 || 12, Math.hypot(x, y) < (R_OUTER + R_INNER) / 2);
  };
  const pick = (e: MouseEvent): void => {
    const v = valueAt(e);
    if (v !== null) setUnit(v);
  };
  const onDial = (e: Event): boolean => !!(e.target as Element | null)?.closest?.('.hdp-clock-dial');
  const focusDial = (): void =>
    wrap.querySelector<SVGElement>('.hdp-clock-dial')?.focus({ preventScroll: true });

  // The dial is rebuilt on every change, so the listeners sit on the wrapper.
  // Press and drag: the hand follows the pointer; an hour is done on release.
  let dragging = false;
  let byPointer = false;
  wrap.addEventListener('pointerdown', (e) => {
    if (!onDial(e) || e.button !== 0) return;
    e.preventDefault(); // no text selection; the focus is set below
    dragging = byPointer = true;
    try {
      wrap.setPointerCapture(e.pointerId);
    } catch {
      /* a synthetic pointer has nothing to capture */
    }
    pick(e);
    focusDial();
  });
  wrap.addEventListener('pointermove', (e) => {
    if (dragging) pick(e);
  });
  wrap.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    if (mode === 'hours') advance();
  });
  wrap.addEventListener('pointercancel', () => {
    dragging = false;
  });
  wrap.addEventListener('click', (e) => {
    e.stopPropagation();
    if (byPointer) {
      byPointer = false; // the press already did it
      return;
    }
    if (!onDial(e)) return;
    pick(e);
    if (mode === 'hours') advance();
  });
  wrap.addEventListener('keydown', (e) => {
    if (!(e.target as Element | null)?.classList?.contains('hdp-clock-dial')) return;
    const size = mode === 'hours' ? 24 : 60;
    const steps: Record<string, number> = {
      ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1,
      PageUp: mode === 'hours' ? 6 : 5, PageDown: mode === 'hours' ? -6 : -5
    };
    let v: number;
    if (e.key in steps) v = current() + steps[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = size - 1;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      advance();
      return;
    } else return;
    e.preventDefault();
    setUnit(((v % size) + size) % size);
  });

  const render = (): void => rebuildKeepingFocus(wrap, draw);
  function draw(): void {
    wrap.innerHTML = '';
    const [hh, mm, ss] = read();
    const pm = hh >= 12;
    const dispH = p.is12 ? ((hh + 11) % 12) + 1 : hh;

    // ----- header (digital) -----
    const head = el('div', 'hdp-clock-head');
    const digit = (value: number, unit: Unit): void => {
      const b = el('button', 'hdp-clock-digit' + (mode === unit ? ' is-active' : ''));
      b.type = 'button';
      b.textContent = pad2(value);
      b.setAttribute('aria-label', `${unitLabel(unit)}: ${pad2(value)}`);
      b.setAttribute('aria-pressed', String(mode === unit));
      b.onclick = () => show(unit);
      head.appendChild(b);
    };
    const colon = (): void => {
      head.appendChild(el('span', 'hdp-clock-colon')).textContent = ':';
    };
    digit(dispH, 'hours');
    colon();
    digit(mm, 'minutes');
    if (withSec) {
      colon();
      digit(ss, 'seconds');
    }
    if (p.is12) {
      const ap = el('div', 'hdp-clock-ampm');
      (['AM', 'PM'] as const).forEach((half) => {
        const on = pm === (half === 'PM');
        const b = el('button', 'hdp-clock-ap' + (on ? ' is-active' : ''));
        b.type = 'button';
        b.textContent = half;
        b.setAttribute('aria-pressed', String(on));
        b.onclick = () => {
          if (on) return;
          p.set(formatTime((hh % 12) + (half === 'PM' ? 12 : 0), mm, ss, withSec));
          render();
        };
        ap.appendChild(b);
      });
      head.appendChild(ap);
    }
    wrap.appendChild(head);

    // ----- dial -----
    const cur = current();
    const s = svg('svg', {
      width: SIZE, height: SIZE, viewBox: `0 0 ${SIZE} ${SIZE}`,
      class: 'hdp-clock-dial' + (mode === 'hours' ? ' is-hours' : ''),
      tabindex: 0, role: 'slider', 'aria-label': unitLabel(),
      'aria-valuemin': 0, 'aria-valuemax': mode === 'hours' ? 23 : 59, 'aria-valuenow': cur,
      'aria-valuetext': mode === 'hours' && p.is12 ? `${dispH} ${pm ? 'PM' : 'AM'}` : pad2(cur)
    });
    s.appendChild(svg('circle', { cx: C, cy: C, r: C - 4, class: 'hdp-clock-face' }));

    // The numbers around the dial, each with the value a click on it picks.
    const marks: Array<{ text: string; angle: number; radius: number; v: number }> = [];
    for (let pos = 1; pos <= 12; pos++) {
      const angle = pos * 30;
      if (mode !== 'hours') {
        marks.push({ text: pad2((pos % 12) * 5), angle, radius: R_OUTER, v: (pos % 12) * 5 });
        continue;
      }
      marks.push({ text: pad2(pos), angle, radius: R_OUTER, v: hourAt(pos, false) });
      if (!p.is12) marks.push({ text: pad2(hourAt(pos, true)), angle, radius: R_INNER, v: hourAt(pos, true) });
    }

    // The hand ends in a filled circle at the exact value — between the numbers
    // too, for a minute like 07.
    const hourMark = marks.find((m) => m.v === hh);
    const [sx, sy] = mode === 'hours' && hourMark ? point(hourMark.angle, hourMark.radius) : point(cur * 6, R_OUTER);
    s.appendChild(svg('line', { x1: C, y1: C, x2: sx, y2: sy, class: 'hdp-clock-hand' }));
    s.appendChild(svg('circle', { cx: C, cy: C, r: 3, class: 'hdp-clock-center' }));
    s.appendChild(svg('circle', { cx: sx, cy: sy, r: R_SEL, class: 'hdp-clock-sel' }));

    // Each number is drawn twice: in the text color, and — only where the
    // selector covers it — in the selector's text color. So a number that is
    // half under the selector stays readable, and no second number lights up.
    const clip = svg('clipPath', { id: clipId });
    clip.appendChild(svg('circle', { cx: sx, cy: sy, r: R_SEL }));
    const over = svg('g', { class: 'hdp-clock-over', 'clip-path': `url(#${clipId})`, 'aria-hidden': 'true' });
    marks.forEach((m) => {
      const [x, y] = point(m.angle, m.radius);
      const text = (): SVGElement => {
        const t = svg('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'hdp-clock-txt' });
        t.textContent = m.text;
        return t;
      };
      const g = svg('g', { class: 'hdp-clock-num' + (m.v === cur ? ' is-active' : ''), 'data-v': m.v });
      g.appendChild(svg('circle', { cx: x, cy: y, r: 15, class: 'hdp-clock-numbg' }));
      g.appendChild(text());
      s.appendChild(g);
      over.appendChild(text());
    });
    s.appendChild(clip);
    s.appendChild(over);
    // A value between two numbers: a dot marks the exact spot.
    if (!marks.some((m) => m.v === cur)) s.appendChild(svg('circle', { cx: sx, cy: sy, r: 2.5, class: 'hdp-clock-seldot' }));
    wrap.appendChild(s);

    // ----- exact −1 / type-in / +1 control for the unit on the dial -----
    const fine = el('div', 'hdp-clock-fine');
    const step = (text: string, delta: number): HTMLButtonElement => {
      const b = el('button', 'hdp-clock-fine-btn');
      b.type = 'button';
      b.textContent = text;
      b.setAttribute('aria-label', `${unitLabel()} ${delta > 0 ? '+1' : '−1'}`);
      const size = mode === 'hours' ? 24 : 60;
      b.onclick = () => setUnit((cur + delta + size) % size);
      return b;
    };
    const val = el('input', 'hdp-clock-fine-val');
    val.type = 'text';
    val.inputMode = 'numeric';
    val.value = pad2(mode === 'hours' ? dispH : cur);
    val.setAttribute('aria-label', unitLabel());
    val.onchange = () => {
      const n = parseInt(val.value, 10);
      if (isNaN(n)) render(); // not a number: show the value again
      else if (mode !== 'hours') setUnit(Math.max(0, Math.min(59, n)));
      else if (p.is12) setUnit((Math.max(1, Math.min(12, n)) % 12) + (pm ? 12 : 0));
      else setUnit(Math.max(0, Math.min(23, n)));
      if (val.isConnected) render(); // a number outside the range was clamped to the same value
    };
    const lbl = el('span', 'hdp-clock-fine-label');
    lbl.textContent = unitLabel();
    fine.append(step('−', -1), val, step('+', 1), lbl);
    wrap.appendChild(fine);
  }

  render();
  return wrap;
}
