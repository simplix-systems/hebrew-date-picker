// DatePicker behavior in the page: open / close, focus, keyboard, ranges,
// limits, runtime updates.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { document, window, hostEl, reset, popups, key, press, day, tick } from './_dom.mjs';
import {
  DatePicker, setGlobalConfig, resetGlobalConfig, parseISO, toISO, gregToHebParts, getMonthsForYear
} from '../lib-cjs/core/index.js';

const G = { calendar: 'gregorian' };
let live = [];
afterEach(() => {
  live.forEach((p) => p.destroy());
  live = [];
  resetGlobalConfig();
  reset();
});

function setup(opts, how = 'mount') {
  const host = hostEl();
  const picks = [];
  const closed = [];
  const starts = [];
  const picker = new DatePicker({
    onRangeStart: (iso) => starts.push(iso),
    ...opts,
    onSelect: (r) => picks.push('iso' in r ? r.iso : [r.start, r.end]),
    onClose: (reason) => closed.push(reason)
  });
  live.push(picker);
  if (how === 'mount') picker.mount(host);
  else if (how === 'open') picker.open(host);
  return { host, picker, picks, closed, starts, root: how === 'mount' ? host : document.body };
}
const title = (root, i = 0) => root.querySelectorAll('.hdp-title')[i].textContent;
const primary = (root) => root.querySelector('.hdp-btn-primary');
const action = (root, text) => [...root.querySelectorAll('.hdp-actions .hdp-btn')].find((b) => b.textContent === text);

// ===== Month formats =====

const monthPill = (root) => root.querySelector('.hdp-title .hdp-pill');
const sub = (root) => root.querySelector('.hdp-sub').textContent;
const monthCells = (root) => {
  monthPill(root).click();
  return [...root.querySelectorAll('.hdp-mygrid-m .hdp-mycell')];
};

test('gregorianMonthFormat: number, number with a three-letter name, or the name', () => {
  const at = (opts) => setup({ ...G, value: '2026-02-10', ...opts }).host;
  assert.equal(monthPill(at({})).textContent, 'פברואר');
  assert.equal(monthPill(at({})).getAttribute('aria-label'), null);

  const number = at({ gregorianMonthFormat: 'number' });
  assert.equal(monthPill(number).textContent, '02');
  assert.equal(monthPill(number).getAttribute('aria-label'), '02 פברואר');
  assert.deepEqual(monthCells(number).map((c) => c.textContent),
    ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']);

  const both = monthCells(at({ gregorianMonthFormat: 'number-name' }));
  assert.deepEqual(both.map((c) => c.textContent), ['01 ינו', '02 פבר', '03 מרץ', '04 אפר', '05 מאי', '06 יונ',
    '07 יול', '08 אוג', '09 ספט', '10 אוק', '11 נוב', '12 דצמ']);
  assert.equal(both[0].title, 'ינואר', 'the full name on hover');
  assert.equal(monthPill(at({ gregorianMonthFormat: 'number-name', lang: 'en' })).textContent, '02 Feb');
  assert.equal(monthPill(at({ gregorianMonthFormat: 'other' })).textContent, 'פברואר', 'an unknown format: names');
});

test('monthLeadingZero: false writes 2 instead of 02, on both calendars', () => {
  const at = (opts) => setup({ ...G, value: '2026-02-10', monthLeadingZero: false, ...opts }).host;
  const both = { gregorianMonthFormat: 'number-name', hebrewMonthFormat: 'number-name' };
  assert.equal(monthPill(at(both)).textContent, '2 פבר');
  assert.equal(sub(at(both)), '5 שבט – 6 אדר ה׳תשפ״ו');
  assert.equal(monthPill(at({ gregorianMonthFormat: 'number' })).textContent, '2');
  assert.equal(monthPill(at({ gregorianMonthFormat: 'number' })).getAttribute('aria-label'), '2 פברואר');
  assert.equal(sub(at({ calendar: 'hebrew', gregorianMonthFormat: 'number' })), '1/2026 – 2/2026');
  assert.equal(monthPill(at({})).textContent, 'פברואר', 'names have no number');
  setGlobalConfig({ monthLeadingZero: false });
  assert.equal(monthPill(setup({ ...G, value: '2026-02-10', gregorianMonthFormat: 'number' }).host).textContent, '2');
});

test('the months and years grids take the height of the day grid they were opened from', () => {
  const rows = (value) => {
    const { host } = setup({ ...G, value });
    monthPill(host).click();
    const read = () => host.querySelector('.hdp-mygrid').style.getPropertyValue('--hdp-rows');
    const months = read();
    monthPill(host).click();
    return [months, read()];
  };
  assert.deepEqual(rows('2026-02-10'), ['5', '5'], 'four weeks still take five rows');
  assert.deepEqual(rows('2026-08-10'), ['6', '6']);
});

test('gregorianMonthFormat also shows on the Hebrew calendar, where Gregorian months appear', () => {
  const at = (gregorianMonthFormat, value) => sub(setup({ calendar: 'hebrew', value, gregorianMonthFormat }).host);
  // Shevat 5786 = 19 Jan - 17 Feb 2026; Tevet 5786 = 21 Dec 2025 - 18 Jan 2026
  assert.equal(at('name', '2026-02-10'), 'ינואר – פברואר 2026');
  assert.equal(at('number', '2026-02-10'), '01/2026 – 02/2026');
  assert.equal(at('number-name', '2026-02-10'), '01 ינו – 02 פבר 2026');
  assert.equal(at('number', '2026-01-10'), '12/2025 – 01/2026');
  assert.equal(at('number-name', '2026-01-10'), '12 דצמ 2025 – 01 ינו 2026');
  // The Hebrew month itself keeps its name.
  assert.equal(monthPill(setup({ calendar: 'hebrew', value: '2026-02-10', gregorianMonthFormat: 'number' }).host).textContent, 'שבט');
});

test('hebrewMonthFormat is separate, and counts from Tishrei or from Nisan', () => {
  const at = (value, opts) => setup({ calendar: 'hebrew', value, hebrewMonthFormat: 'number', ...opts }).host;
  const cells = (value, opts) => monthCells(at(value, opts)).map((c) => c.textContent);
  const leap = '2027-04-22'; // 15 Nisan 5787, a leap year
  const common = '2026-04-02'; // 15 Nisan 5786
  assert.equal(monthPill(at(common)).textContent, '07');
  assert.equal(monthPill(at(leap)).textContent, '08');
  assert.equal(monthPill(at(leap)).getAttribute('aria-label'), '08 ניסן');
  assert.deepEqual(cells(leap), ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13']);
  const nisan = { hebrewMonthNumbering: 'nisan' };
  assert.equal(monthPill(at(leap, nisan)).textContent, '01');
  assert.deepEqual(cells(common, nisan), ['07', '08', '09', '10', '11', '12', '01', '02', '03', '04', '05', '06']);
  assert.deepEqual(cells(leap, nisan), ['07', '08', '09', '10', '11', '12', '13', '01', '02', '03', '04', '05', '06']);
  assert.deepEqual(cells(common, { hebrewMonthFormat: 'number-name' }).slice(5, 7), ['06 אדר', '07 ניסן']);
  // The Hebrew months under a Gregorian title follow it; the Gregorian title doesn't.
  const greg = setup({ ...G, value: '2026-04-02', hebrewMonthFormat: 'number' }).host;
  assert.equal(monthPill(greg).textContent, 'אפריל');
  assert.equal(sub(greg), '07 – 08 ה׳תשפ״ו');
});

test('month formats at month precision: the preview follows, the picked value does not change', () => {
  const formats = { gregorianMonthFormat: 'number', hebrewMonthFormat: 'number-name' };
  const g = setup({ ...G, ...formats, precision: 'month', value: '2026-02-01' });
  assert.match(g.host.querySelector('.hdp-preview').textContent, /: \d\d שבט תשפ״ו$/);
  g.host.querySelectorAll('.hdp-mycell')[4].click();
  assert.deepEqual(g.picks, ['2026-05-01']);
  const heb = setup({ calendar: 'hebrew', ...formats, precision: 'month', value: '2026-04-02' });
  assert.match(heb.host.querySelector('.hdp-preview').textContent, /: 04\/2026$/);
});

test('month formats can be the app\'s default', () => {
  setGlobalConfig({ gregorianMonthFormat: 'number', hebrewMonthFormat: 'number', hebrewMonthNumbering: 'nisan' });
  assert.equal(monthPill(setup({ ...G, value: '2026-02-10' }).host).textContent, '02');
  assert.equal(monthPill(setup({ calendar: 'hebrew', value: '2026-04-02' }).host).textContent, '01');
  assert.equal(monthPill(setup({ ...G, value: '2026-02-10', gregorianMonthFormat: 'name' }).host).textContent, 'פברואר');
});

// ===== Opening and closing =====

test('onClose reports the reason once, and only for a popup that was open', () => {
  const { host, picker, closed } = setup(G, 'open');
  assert.deepEqual(closed, [], 'opening is not closing');
  picker.close();
  picker.close();
  picker.destroy();
  assert.deepEqual(closed, ['api']);
  picker.open(host);
  key(document.body, 'Escape');
  picker.open(host);
  press(document.body);
  picker.open(host);
  day(document.body, picker.getValue().iso || document.querySelector('.is-today').dataset.iso).click();
  assert.deepEqual(closed, ['api', 'escape', 'outside', 'select']);
});

test('an inline picker never reports onClose', () => {
  const { host, picker, closed } = setup({ ...G, value: '2026-06-10' });
  primary(host).click();
  picker.close();
  picker.destroy();
  assert.deepEqual(closed, []);
});

test('opening and closing leaves no document / window listeners behind', async () => {
  let count = 0;
  const undo = [document, window].map((t) => {
    const { addEventListener: add, removeEventListener: remove } = t;
    t.addEventListener = function (...a) { count++; return add.apply(this, a); };
    t.removeEventListener = function (...a) { count--; return remove.apply(this, a); };
    return () => { delete t.addEventListener; delete t.removeEventListener; };
  });
  const { host, picker } = setup(G, 'none');
  for (let i = 0; i < 5; i++) picker.open(host).close();
  await tick();
  picker.open(host);
  await tick();
  picker.close();
  undo.forEach((f) => f());
  assert.equal(count, 0);
});

test('two pickers on one anchor: the second replaces the first', () => {
  const { host, closed } = setup(G, 'open');
  const other = new DatePicker(G).open(host);
  live.push(other);
  assert.equal(popups().length, 1);
  assert.deepEqual(closed, ['api']);
});

test('moving focus elsewhere closes the popup', async () => {
  const input = hostEl('<input>').firstChild;
  const { closed } = setup(G, 'open');
  await tick();
  input.focus();
  assert.deepEqual(closed, ['outside']);
});

test('Escape closes only the picker and gives focus back', () => {
  let reachedPage = 0;
  const onKey = () => reachedPage++;
  document.addEventListener('keydown', onKey);
  const button = hostEl('<button>pick</button>').firstChild;
  button.focus();
  const picker = new DatePicker(G).open(button);
  live.push(picker);
  assert.ok(document.activeElement.classList.contains('hdp-cal'), 'the grid is focused');
  key(document.activeElement, 'Escape');
  document.removeEventListener('keydown', onKey);
  assert.equal(popups().length, 0);
  assert.equal(document.activeElement, button);
  assert.equal(reachedPage, 0, 'a surrounding modal must not close too');
});

test('Tab after the last control closes the popup with focus back on the anchor', () => {
  const button = hostEl('<button>pick</button>').firstChild;
  button.focus();
  const reasons = [];
  live.push(new DatePicker({ ...G, onClose: (r) => reasons.push(r) }).open(button));
  const last = [...document.querySelectorAll('.hdp-popup button')].at(-1);
  last.focus();
  const e = key(last, 'Tab');
  assert.deepEqual(reasons, ['tab']);
  assert.equal(document.activeElement, button);
  assert.equal(e.defaultPrevented, false, 'the browser goes on to the next field');
});

test('a Tab pressed right after opening still closes the popup it leaves', () => {
  const host = hostEl('<input><input>');
  const [first, second] = host.children;
  first.focus();
  live.push(new DatePicker({ ...G, autoFocus: false }).open(first));
  key(first, 'Tab');
  second.focus(); // no tick in between
  assert.equal(popups().length, 0);
});

test('a month that spans two years names both of them', () => {
  const sub = (opts) => setup(opts).host.querySelector('.hdp-sub').textContent;
  assert.equal(sub({ calendar: 'hebrew', value: '2026-12-23' }), 'דצמבר 2026 – ינואר 2027');
  assert.equal(sub({ calendar: 'hebrew', value: '2026-06-20' }), 'יוני – יולי 2026');
  assert.equal(sub({ ...G, value: '2026-09-10' }), 'אלול ה׳תשפ״ו – תשרי ה׳תשפ״ז');
});

test('the English preview spells the month out', () => {
  const text = (lang) => setup({ calendar: 'hebrew', lang, value: '2026-10-06' }).host.querySelector('.hdp-preview').textContent;
  assert.match(text('en'), /Oct 6, 2026/);
  assert.match(text('he'), /6\.10\.2026/);
});

test('inside a modal dialog the popup is added to the dialog, not to the inert page', () => {
  const dialog = hostEl('<dialog open><span></span></dialog>').firstChild;
  live.push(new DatePicker(G).open(dialog.firstChild));
  assert.equal(popups()[0].parentElement, dialog);
});

test('appendTo chooses where the popup is added', () => {
  const place = hostEl();
  setup({ ...G, appendTo: place }, 'open');
  assert.equal(popups()[0].parentElement, place);
});

// ===== Keyboard =====

test('arrow keys mark a day without emitting; OK emits the marked day', () => {
  const { host, picks } = setup({ ...G, value: '2026-06-10' });
  const grid = host.querySelector('.hdp-cal');
  key(grid, 'ArrowLeft'); // RTL: left is forward
  key(grid, 'ArrowDown');
  assert.deepEqual(picks, []);
  assert.equal(host.querySelector('.is-selected').dataset.iso, '2026-06-18');
  primary(host).click();
  assert.deepEqual(picks, ['2026-06-18']);
});

test('in English (LTR) the right arrow goes forward', () => {
  const { host, picks } = setup({ ...G, lang: 'en', value: '2026-06-10' });
  key(host.querySelector('.hdp-cal'), 'ArrowRight');
  key(host.querySelector('.hdp-cal'), 'Enter');
  assert.deepEqual(picks, ['2026-06-11']);
});

test('PageUp / PageDown move a month, with Shift a year', () => {
  const { host } = setup({ ...G, value: '2026-06-10' });
  const grid = host.querySelector('.hdp-cal');
  key(grid, 'PageDown');
  assert.match(title(host), /יולי/);
  key(grid, 'PageUp', { shiftKey: true });
  assert.match(title(host), /2025/);
});

test('the keyboard cannot leave [min, max]', () => {
  const { host, picks } = setup({ ...G, value: '2026-06-10', min: '2026-06-08', max: '2026-06-12' });
  const grid = host.querySelector('.hdp-cal');
  for (let i = 0; i < 6; i++) key(grid, 'ArrowDown');
  key(grid, 'Enter');
  assert.deepEqual(picks, ['2026-06-12']);
});

// ===== Value =====

test('without a value nothing looks selected', () => {
  const { host } = setup({});
  assert.equal(host.querySelector('.is-selected'), null);
  assert.match(host.querySelector('.hdp-preview').textContent, /—/);
});

test('Clear removes the mark from an inline calendar', () => {
  const single = setup({ ...G, value: '2026-06-10' });
  action(single.host, 'נקה').click();
  assert.equal(single.host.querySelector('.is-selected'), null);
  assert.deepEqual(single.picks, ['']);
  const range = setup({ ...G, mode: 'range', value: { start: '2026-06-10', end: '2026-06-12' } });
  action(range.host, 'נקה').click();
  assert.equal(range.host.querySelector('.is-range-start, .is-in-range, .is-range-end'), null);
});

test('setValue with the value it already has keeps the visible month', () => {
  const { host, picker } = setup({ ...G, value: '2026-06-10' });
  host.querySelectorAll('.hdp-nav:not(.hdp-nav-year)')[1].click();
  const before = title(host);
  picker.setValue('2026-06-10');
  assert.equal(title(host), before);
});

test('setValue updates the time controls too', () => {
  const { host, picker, picks } = setup({ ...G, time: true, value: '2026-06-10T08:00' });
  picker.setValue('2026-06-11T17:45:00');
  assert.deepEqual([...host.querySelectorAll('.hdp-time-sel')].map((s) => s.value), ['17', '45']);
  primary(host).click();
  assert.deepEqual(picks, ['2026-06-11T17:45']);
});

test('Today is snapped to the precision, and disabled outside [min, max]', () => {
  const { host, picks } = setup({ ...G, precision: 'month' });
  action(host, 'היום').click();
  assert.match(picks[0], /-01$/);
  const old = setup({ ...G, value: '2020-06-10', max: '2020-06-15' });
  assert.equal(action(old.host, 'היום').disabled, true);
});

// ===== Ranges =====

test('range: the dates are shown on opening, and a finished range is emitted once', () => {
  const { host, picks, closed } = setup({ ...G, mode: 'range', value: { start: '2026-06-10', end: '2026-06-20' } }, 'open');
  assert.match(document.querySelector('.hdp-range-hint').textContent, /2026-06-10.*2026-06-20/);
  day(document.body, '2026-06-12').click();
  assert.deepEqual(picks, [['2026-06-12', '2026-06-20']]);
  assert.deepEqual(closed, ['select']);
  assert.ok(host);
});

test('range: two clicks in one calendar make a range', () => {
  const { host, picks } = setup({ ...G, mode: 'range', value: null });
  const [a, b] = [...host.querySelectorAll('.hdp-cal')[0].querySelectorAll('.hdp-cell:not(.is-outside)')]
    .filter((_, i) => i === 3 || i === 9);
  const isos = [a.dataset.iso, b.dataset.iso];
  b.click();
  day(host, isos[0]).click();
  assert.deepEqual(picks.at(-1), isos, 'sorted');
});

test('range: the end calendar opens a month after the start, whatever the timezone', () => {
  const { host } = setup({ ...G, mode: 'range', value: { start: '2026-01-01', end: '' } });
  assert.match(title(host, 0), /ינואר/);
  assert.match(title(host, 1), /פברואר/);
});

test('presets outside [min, max] are disabled, partly outside are cut', () => {
  const { host, picks } = setup({
    ...G, mode: 'range', min: '2026-06-05', max: '2026-06-15',
    presets: [
      { label: 'out', range: { start: '2026-01-01', end: '2026-01-31' } },
      { label: 'part', range: { start: '2026-06-01', end: '2026-06-10' } }
    ]
  });
  const [out, part] = host.querySelectorAll('.hdp-preset');
  assert.equal(out.disabled, true);
  part.click();
  assert.deepEqual(picks, [['2026-06-05', '2026-06-10']]);
});

test('range at month precision shades the months between the endpoints', () => {
  const { host } = setup({ ...G, mode: 'range', precision: 'month', value: { start: '2026-03-01', end: '2026-06-01' } });
  const cal = host.querySelector('.hdp-cal');
  assert.equal(cal.querySelectorAll('.hdp-mycell.is-in-range').length, 2);
  assert.equal(cal.querySelectorAll('.hdp-mycell.is-selected').length, 2);
});

const RANGE = { ...G, mode: 'range', value: { start: '2026-06-10', end: '2026-06-20' } };
const EMPTY = { ...G, mode: 'range', min: '2026-06-01', max: '2026-06-30' };

test("rangeBehavior 'restart': the first click starts over, the second completes and closes", () => {
  const { picks, closed, starts } = setup({ ...RANGE, rangeBehavior: 'restart' }, 'open');
  day(document.body, '2026-06-12').click();
  assert.deepEqual([picks, closed, starts], [[], [], ['2026-06-12']], 'nothing is reported yet');
  assert.equal(document.querySelectorAll('.is-in-range').length, 0, 'the old range is unmarked');
  day(document.body, '2026-06-16', 1).click();
  assert.deepEqual(picks, [['2026-06-12', '2026-06-16']], 'one report for the whole range');
  assert.deepEqual(closed, ['select']);
});

test("rangeBehavior 'restart' can be the app's default, and starts over on an inline picker too", () => {
  setGlobalConfig({ rangeBehavior: 'restart' });
  const { host, picks } = setup(RANGE);
  for (const iso of ['2026-06-12', '2026-06-14', '2026-06-02', '2026-06-04']) day(host, iso).click();
  assert.deepEqual(picks, [['2026-06-12', '2026-06-14'], ['2026-06-02', '2026-06-04']]);
});

test('closeOnAdjust: moving one end of a complete range closes like closeOnSelect, or stays open', () => {
  const closes = setup(RANGE, 'open');
  day(document.body, '2026-06-12').click();
  assert.deepEqual([closes.picks, closes.closed], [[['2026-06-12', '2026-06-20']], ['select']]);

  const stays = setup({ ...RANGE, closeOnAdjust: false }, 'open');
  day(document.body, '2026-06-12').click();
  day(document.body, '2026-06-18', 1).click();
  assert.deepEqual(stays.picks, [['2026-06-12', '2026-06-20'], ['2026-06-12', '2026-06-18']]);
  assert.deepEqual(stays.closed, [], 'the end moved too, and the popup is still open');
  stays.picker.close();

  const first = setup({ ...EMPTY, closeOnAdjust: false }, 'open');
  day(document.body, '2026-06-12').click();
  day(document.body, '2026-06-14').click();
  assert.deepEqual(first.closed, ['select'], 'completing a new range still closes');

  const only = setup({ ...RANGE, closeOnSelect: false, closeOnAdjust: true }, 'open');
  day(document.body, '2026-06-12').click();
  assert.deepEqual(only.closed, ['select']);
});

test('inline: a day marked with the arrows goes back to the value when the focus leaves', () => {
  const { host, picks } = setup({ ...G, value: '2026-06-10' });
  const selected = () => host.querySelector('.hdp-cell.is-selected').dataset.iso;
  key(host.querySelector('.hdp-cal'), 'ArrowDown');
  assert.equal(selected(), '2026-06-17');
  host.querySelector('.hdp').dispatchEvent(new window.Event('focusout', { bubbles: true }));
  assert.equal(selected(), '2026-06-10');
  key(host.querySelector('.hdp-cal'), 'ArrowDown');
  key(host.querySelector('.hdp-cal'), 'Enter');
  host.querySelector('.hdp').dispatchEvent(new window.Event('focusout', { bubbles: true }));
  assert.deepEqual([selected(), picks], ['2026-06-17', ['2026-06-17']], 'a picked day stays');
});

test('a range of months marks only its own ends, and presets give the first of the month', () => {
  const { host, picks } = setup({ ...G, mode: 'range', precision: 'month', value: null, presets: true });
  const cell = (col, i) => host.querySelectorAll('.hdp-col')[col].querySelectorAll('.hdp-mycell')[i];
  cell(0, 0).click();
  cell(0, 2).click();
  cell(1, 4).click();
  const marked = (i) => cell(0, i).classList.contains('is-selected');
  assert.deepEqual([marked(0), marked(2)], [true, false], 'the month that was the end is no longer marked');
  host.querySelector('.hdp-preset').click();
  assert.match(picks.at(-1)[0], /-01$/);
});

test('half a range is reported only with emitPartial', () => {
  const quiet = setup(EMPTY);
  day(quiet.host, '2026-06-12').click();
  assert.deepEqual([quiet.picks, quiet.starts], [[], ['2026-06-12']]);
  assert.equal(primary(quiet.host).disabled, true, 'OK waits for the second day');
  assert.match(quiet.host.querySelector('.hdp-range-hint').textContent, /2026-06-12.*…/);
  day(quiet.host, '2026-06-14').click();
  assert.equal(primary(quiet.host).disabled, false);
  assert.deepEqual(quiet.picks, [['2026-06-12', '2026-06-14']]);
  const loud = setup({ ...EMPTY, emitPartial: true });
  day(loud.host, '2026-06-12').click();
  assert.deepEqual(loud.picks, [['2026-06-12', '']]);
});

test('an unfinished range is dropped on closing; singleDayRange takes the day as both ends', () => {
  const { host, picker, picks } = setup({ ...RANGE, rangeBehavior: 'restart' }, 'open');
  day(document.body, '2026-06-12').click();
  press(document.body);
  assert.deepEqual(picks, []);
  assert.deepEqual(picker.getValue(), { start: '2026-06-10', end: '2026-06-20', type: 'gregorian' });
  picker.open(host);
  assert.equal(day(document.body, '2026-06-20').classList.contains('is-range-end'), true, 'the real value is back');
  picker.close();

  const one = setup({ ...EMPTY, singleDayRange: true }, 'open');
  day(document.body, '2026-06-12').click();
  press(document.body);
  assert.deepEqual(one.picks, [['2026-06-12', '2026-06-12']]);
  one.picker.setValue(null);
  one.picker.open(one.host);
  day(document.body, '2026-06-14').click();
  key(document.body, 'Escape');
  assert.equal(one.picks.length, 1, 'Esc cancels');
});

test('OK does not repeat what a click has just reported', () => {
  const range = setup({ ...RANGE, closeOnSelect: false }, 'open');
  day(document.body, '2026-06-12').click();
  primary(document.body).click();
  assert.deepEqual(range.picks, [['2026-06-12', '2026-06-20']]);
  assert.deepEqual(range.closed, ['select']);
  const time = setup({ ...G, time: true, value: '2026-06-10T08:00' });
  day(time.host, '2026-06-11').click();
  primary(time.host).click();
  time.picker.setValue('2026-06-12T08:00');
  primary(time.host).click();
  assert.deepEqual(time.picks, ['2026-06-11T08:00', '2026-06-12T08:00'], 'a value set since is confirmed');
});

test('the value the app already has does not disturb a half-picked range', () => {
  const { host, picker, picks } = setup({ ...RANGE, rangeBehavior: 'restart' });
  day(host, '2026-06-12').click();
  picker.setValue({ start: '2026-06-10', end: '2026-06-20' });
  day(host, '2026-06-14').click();
  assert.deepEqual(picks, [['2026-06-12', '2026-06-14']]);
});

test('the two calendars of a range open on consecutive months, in both calendars', () => {
  const months = (y) => getMonthsForYear(y);
  for (const start of ['2025-01-30', '2025-04-28', '2026-02-18', '2026-01-31', '2026-12-01', '2027-02-08']) {
    for (const calendar of ['hebrew', 'gregorian']) {
      const { host, picker } = setup({ calendar, mode: 'range', value: { start, end: '' } });
      const d = parseISO(start);
      const p = gregToHebParts(d);
      const list = [...months(p.year), ...months(p.year + 1)];
      const next = calendar === 'hebrew'
        ? list[list.findIndex((m) => m.num === p.month) + 1].name
        : new Intl.DateTimeFormat('he-IL', { month: 'long' }).format(new Date(d.getFullYear(), d.getMonth() + 1, 1));
      assert.ok(title(host, 1).startsWith(next), `${calendar} ${start}: ${title(host, 0)} > ${title(host, 1)}, expected ${next}`);
      picker.destroy();
    }
  }
});

// ===== Blocked days =====

const isShabbat = (iso) => parseISO(iso).getDay() === 6;

test('disabledDates / isDateDisabled: not by a click, the keyboard, OK or a preset', () => {
  const { host, picks } = setup({
    ...G, value: '2026-06-11', isDateDisabled: isShabbat, disabledDates: ['2026-06-12', { start: '2026-06-15', end: '2026-06-17' }]
  });
  for (const iso of ['2026-06-12', '2026-06-13', '2026-06-15', '2026-06-16', '2026-06-17']) {
    assert.ok(day(host, iso).classList.contains('is-disabled'), iso);
    day(host, iso).click();
  }
  const grid = host.querySelector('.hdp-cal');
  key(grid, 'ArrowLeft'); // onto the 12th: the cursor may walk over it
  key(grid, 'Enter');
  assert.deepEqual(picks, []);
  assert.equal(host.querySelector('.is-selected').dataset.iso, '2026-06-11');
  key(grid, 'ArrowLeft');
  key(grid, 'ArrowLeft');
  key(grid, 'Enter');
  assert.deepEqual(picks, ['2026-06-14']);
  const range = setup({ ...RANGE, isDateDisabled: isShabbat, presets: [
    { label: 'cut', range: { start: '2026-06-06', end: '2026-06-13' } },
    { label: 'none', range: { start: '2026-06-13', end: '2026-06-13' } }
  ] });
  const [cut, none] = range.host.querySelectorAll('.hdp-preset');
  assert.equal(none.disabled, true);
  cut.click();
  assert.deepEqual(range.picks, [['2026-06-07', '2026-06-12']]);
});

test('at month precision a month is blocked by the rule or by a span that covers it', () => {
  const { host } = setup({
    ...G, precision: 'month', value: '2026-01-01', isDateDisabled: (iso) => iso === '2026-03-01',
    disabledDates: ['2026-04-01', { start: '2026-05-01', end: '2026-05-31' }]
  });
  const off = [...host.querySelectorAll('.hdp-mycell')].map((c, i) => c.disabled && i + 1).filter(Boolean);
  assert.deepEqual(off, [3, 5]);
});

// ===== Changes in place =====

test('update() swaps presets and rules inside an open popup', () => {
  const { picker, picks } = setup({ ...RANGE, presets: [{ label: 'x', range: () => ({ start: '2026-06-01', end: '2026-06-02' }) }] }, 'open');
  const panel = popups()[0];
  picker.update({ presets: [{ label: 'x', range: () => ({ start: '2026-06-03', end: '2026-06-04' }) }], isDateDisabled: isShabbat });
  assert.equal(popups()[0], panel);
  assert.ok(day(panel, '2026-06-13').classList.contains('is-disabled'));
  panel.querySelector('.hdp-preset').click();
  assert.deepEqual(picks, [['2026-06-03', '2026-06-04']]);
});

test('zIndex, by option, by global config, or left to the stylesheet', () => {
  const z = () => popups()[0].style.getPropertyValue('--hdp-z-index');
  const { host, picker } = setup(G, 'open');
  assert.equal(z(), '');
  picker.update({ zIndex: 1060 });
  assert.equal(z(), '1060');
  picker.close();
  setGlobalConfig({ zIndex: 50 });
  setup(G, 'open');
  assert.equal(z(), '50');
  assert.ok(host);
});

test('appendTo takes a selector; one that matches nothing falls back to the page', () => {
  const place = hostEl();
  place.id = 'layer';
  const { picker } = setup({ ...G, appendTo: '#layer' }, 'open');
  assert.equal(popups()[0].parentElement, place);
  picker.close();
  setup({ ...G, appendTo: '#missing' }, 'open');
  assert.equal(popups()[0].parentElement, document.body);
});

test('readonly: an inline calendar can be browsed but not changed', () => {
  const { host, picker, picks } = setup({ ...RANGE, readonly: true, presets: true, time: true });
  day(host, '2026-06-12').click();
  key(host.querySelector('.hdp-cal'), 'Enter');
  assert.ok([...host.querySelectorAll('.hdp-actions button, .hdp-preset:not(.hdp-preset-custom)')].every((b) => b.disabled));
  assert.ok(host.querySelector('.hdp-time').hasAttribute('inert'));
  host.querySelectorAll('.hdp-nav:not(.hdp-nav-year)')[1].click();
  assert.match(title(host), /יולי/);
  assert.deepEqual(picks, []);
  picker.setReadonly(false);
  day(host, '2026-06-12').click();
  assert.equal(picks.length, 1);
  assert.equal(setup({ ...G, readonly: true }, 'open').picker.opened, false);
});

test('the popup is a named dialog', () => {
  setup({ ...G, lang: 'en' }, 'open');
  assert.equal(popups()[0].getAttribute('role'), 'dialog');
  assert.equal(popups()[0].getAttribute('aria-label'), 'Calendar');
  assert.equal(setup(G).host.querySelector('.hdp').hasAttribute('role'), false);
});

test('a Date is taken as the day it shows in local time', () => {
  const late = new Date(2026, 5, 10, 23, 30);
  assert.equal(setup({ ...G, value: late }).picker.getValue().iso, '2026-06-10');
  assert.equal(setup({ ...G, time: true, value: late }).picker.getValue().iso, '2026-06-10T23:30');
  const { picker } = setup({ ...RANGE, value: { start: new Date(2026, 5, 10), end: new Date(2026, 5, 12) } });
  assert.deepEqual([picker.getValue().start, picker.getValue().end], ['2026-06-10', '2026-06-12']);
  picker.setValue(new Date(NaN));
  assert.equal(picker.getValue().start, '');
  assert.equal(toISO(late), '2026-06-10');
});

// ===== Hebrew years =====

test('stepping years: Adar ↔ Adar II', () => {
  const { host } = setup({ calendar: 'hebrew', value: '2026-03-05' }); // 16 Adar 5786
  const years = () => host.querySelectorAll('.hdp-nav-year');
  years()[1].click();
  assert.match(title(host), /אדר ב/);
  years()[0].click();
  assert.match(title(host), /אדר(?! [אב]׳)/);
});

// ===== Language, theme, disabled =====

test('setLang switches names, labels and direction, and keeps custom labels', () => {
  const { host, picker } = setup({ calendar: 'hebrew', value: '2026-06-10', labels: { today: 'NOW' } });
  picker.setLang('en');
  const text = host.textContent;
  assert.match(text, /Sivan/);
  assert.match(text, /Clear/);
  assert.match(text, /NOW/);
  assert.equal(host.querySelector('.hdp').dir, 'ltr');
  assert.equal(host.querySelector('.is-selected').dataset.iso, '2026-06-10');
});

test("lang 'auto' follows the page language while mounted", async () => {
  document.documentElement.lang = 'en-GB';
  const { host, picker } = setup({ ...G, lang: 'auto' });
  assert.equal(host.querySelector('.hdp').dir, 'ltr');
  document.documentElement.lang = 'he';
  await tick();
  assert.equal(host.querySelector('.hdp').dir, 'rtl');
  picker.destroy();
});

test("lang 'auto': the nearest lang attribute wins, and no lang at all means Hebrew", () => {
  document.documentElement.lang = 'he';
  const host = hostEl('<div lang="en"><p></p></div>');
  live.push(new DatePicker({ ...G, lang: 'auto' }).mount(host.querySelector('p')));
  assert.equal(host.querySelector('.hdp').dir, 'ltr');
  document.documentElement.removeAttribute('lang');
  assert.equal(setup({ ...G, lang: 'auto' }).host.querySelector('.hdp').dir, 'rtl');
});

test('the default language stays Hebrew, whatever the page says', () => {
  document.documentElement.lang = 'en';
  assert.equal(setup(G).host.querySelector('.hdp').dir, 'rtl');
});

test('global labels belong to the global language; the other one keeps its own', () => {
  setGlobalConfig({ labels: { confirm: 'GO' } });
  assert.equal(primary(setup(G).host).textContent, 'GO');
  assert.equal(primary(setup({ ...G, lang: 'en' }).host).textContent, 'OK');
  setGlobalConfig({ lang: 'en', locale: 'en-US' });
  assert.equal(primary(setup(G).host).textContent, 'GO');
  assert.match(title(setup({ ...G, lang: 'he', value: '2026-06-10' }).host), /יוני/);
});

test('disabled: nothing can be picked until it is enabled', () => {
  const { host, picker, picks } = setup({ ...G, value: '2026-06-10', disabled: true });
  day(host, '2026-06-15').click();
  primary(host).click();
  assert.deepEqual(picks, []);
  picker.setDisabled(false);
  day(host, '2026-06-15').click();
  assert.deepEqual(picks, ['2026-06-15']);
  picker.setDisabled(true);
  assert.equal(setup({ ...G, disabled: true }, 'open').picker.opened, false);
});

test('text on the accent color is dark on a light accent and white on a dark one', () => {
  const on = (primaryColor) =>
    setup({ ...G, primaryColor }).host.querySelector('.hdp').style.getPropertyValue('--hdp-on-primary');
  assert.equal(on('#fde047'), '#111827');
  assert.equal(on('#1e3a8a'), '#ffffff');
});

// ===== Years view: typing and the wheel =====

test('years view: typing a year goes to it — letters in the millennium on screen, or four digits', () => {
  const heb = setup({ calendar: 'hebrew', value: '2026-06-10' }).host; // 5786
  heb.querySelectorAll('.hdp-title .hdp-pill')[1].click();
  const cal = heb.querySelector('.hdp-cal');
  for (const k of 'תתקצט') key(cal, k);
  assert.equal(heb.querySelector('.hdp-mycell.is-cursor').textContent, 'תתקצ״ט');
  assert.equal(heb.querySelector('.hdp-typed').textContent, 'תתקצט');
  assert.match(title(heb), /^ה׳תתק״פ/);
  key(cal, 'Backspace');
  assert.equal(heb.querySelector('.hdp-mycell.is-cursor').textContent, 'תתק״צ');
  // the thousands typed too: another millennium
  const other = setup({ calendar: 'hebrew', value: '2026-06-10' }).host;
  other.querySelectorAll('.hdp-title .hdp-pill')[1].click();
  for (const k of 'גתש') key(other.querySelector('.hdp-cal'), k);
  assert.equal(other.querySelector('.hdp-mycell.is-cursor').textContent, 'ת״ש');
  assert.match(title(other), /^ג׳ת״ש/);

  const greg = setup({ ...G, value: '2026-06-10' }).host;
  greg.querySelectorAll('.hdp-title .hdp-pill')[1].click();
  const gcal = greg.querySelector('.hdp-cal');
  for (const k of '199') key(gcal, k);
  assert.equal(greg.querySelector('.hdp-mycell.is-cursor').textContent, '2026', 'three digits are not a year yet');
  key(gcal, '9');
  assert.equal(greg.querySelector('.hdp-mycell.is-cursor').textContent, '1999');
  key(gcal, 'ת');
  assert.equal(greg.querySelector('.hdp-typed').textContent, '1999', 'Hebrew letters mean nothing on the Gregorian calendar');
});

test('years view: the wheel turns a block of years, and only there', () => {
  const { host } = setup({ ...G, value: '2026-06-10' });
  const cal = host.querySelector('.hdp-cal');
  const wheel = (deltaY) => {
    const e = new window.WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
    cal.dispatchEvent(e);
    return e.defaultPrevented;
  };
  assert.equal(wheel(100), false, 'the day view leaves the wheel to the page');
  host.querySelectorAll('.hdp-title .hdp-pill')[1].click();
  assert.equal(title(host), '2020 – 2039');
  assert.equal(wheel(100), true);
  assert.equal(title(host), '2040 – 2059');
});

// ===== The analog clock =====

test('clock: a number picks the hour and shows the minutes; the keyboard steps any unit exactly', () => {
  const { host, picks } = setup({ ...G, value: '2026-06-10T08:30', time: true, timeStyle: 'clock' });
  const clock = host.querySelector('.hdp-clock');
  const digits = () => [...clock.querySelectorAll('.hdp-clock-digit')].map((d) => d.textContent + (d.classList.contains('is-active') ? '*' : ''));
  const dial = () => clock.querySelector('.hdp-clock-dial');
  assert.deepEqual(digits(), ['08*', '30']);
  clock.querySelector('.hdp-clock-num[data-v="14"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.deepEqual(digits(), ['14', '30*']);
  key(dial(), 'ArrowUp');
  key(dial(), 'ArrowUp');
  assert.deepEqual(digits(), ['14', '32*']);
  assert.equal(picks.at(-1), '2026-06-10T14:32');
  assert.equal(clock.querySelectorAll('.hdp-clock-num.is-active').length, 0, 'no number lights up for a minute between two of them');
  assert.ok(clock.querySelector('.hdp-clock-seldot'));
  // the hour, with the keyboard alone
  clock.querySelector('.hdp-clock-digit').click();
  key(dial(), 'ArrowDown');
  assert.deepEqual(digits(), ['13*', '32']);
  key(dial(), 'Enter');
  assert.deepEqual(digits(), ['13', '32*']);
  assert.equal(clock.querySelector('.hdp-clock-fine-label').textContent, 'דקות');
  assert.equal(dial().getAttribute('aria-valuenow'), '32');
});

test('clock, 12-hour: the stepper takes a typed hour on the half of the day in use', () => {
  const { host, picks } = setup({ ...G, value: '2026-06-10T15:05', time: true, timeStyle: 'clock', timeFormat: '12' });
  const input = host.querySelector('.hdp-clock-fine-val');
  assert.equal(input.value, '03');
  input.value = '12';
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(picks.at(-1), '2026-06-10T12:05');
});

// ===== More =====

test('"Today" closes a popup that closes on a pick', () => {
  const first = setup(G, 'open');
  action(document.body, 'היום').click();
  assert.deepEqual(first.closed, ['select']);
  assert.equal(first.picks.length, 1);
  const keep = setup({ ...G, closeOnSelect: false }, 'open');
  action(document.body, 'היום').click();
  assert.equal(keep.picker.opened, true);
});

test('a range on one day is reported in the order of its times, and its echo changes nothing', () => {
  const value = { start: '2026-06-10T09:00', end: '2026-06-10T17:00' };
  const { host, picker, picks } = setup({ ...G, mode: 'range', time: true, value });
  const hour = () => host.querySelector('.hdp-time-sel');
  hour().value = '20'; // the start, moved past the end
  hour().dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.deepEqual(picks.at(-1), ['2026-06-10T17:00', '2026-06-10T20:00']);
  picker.setValue({ start: picks.at(-1)[0], end: picks.at(-1)[1] }); // what a model hands back
  assert.equal(hour().value, '20', 'the control keeps what the user set');
});
