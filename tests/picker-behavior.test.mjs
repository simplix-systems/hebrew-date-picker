// DatePicker behavior in the page: open / close, focus, keyboard, ranges,
// limits, runtime updates.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { document, window, hostEl, reset, popups, key, press, day, tick } from './_dom.mjs';
import { DatePicker, setGlobalConfig, resetGlobalConfig } from '../lib-cjs/core/index.js';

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
  const picker = new DatePicker({
    ...opts,
    onSelect: (r) => picks.push('iso' in r ? r.iso : [r.start, r.end]),
    onClose: (reason) => closed.push(reason)
  });
  live.push(picker);
  if (how === 'mount') picker.mount(host);
  else if (how === 'open') picker.open(host);
  return { host, picker, picks, closed, root: how === 'mount' ? host : document.body };
}
const title = (root, i = 0) => root.querySelectorAll('.hdp-title')[i].textContent;
const primary = (root) => root.querySelector('.hdp-btn-primary');
const action = (root, text) => [...root.querySelectorAll('.hdp-actions .hdp-btn')].find((b) => b.textContent === text);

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
