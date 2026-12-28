// DateInput behavior: typing, pasting, keyboard flow, limits, runtime updates.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { document, window, hostEl, reset, popups, key, type, paste, tick } from './_dom.mjs';
import { DateInput, resetGlobalConfig } from '../lib-cjs/core/index.js';
import { maskDate, parseDateText } from '../lib-cjs/core/date-input.js';

const G = { calendar: 'gregorian', displayCalendar: 'gregorian' };
let live = [];
afterEach(() => {
  live.forEach((f) => f.destroy());
  live = [];
  resetGlobalConfig();
  reset();
});

function setup(opts = {}, html = '') {
  const host = hostEl(html);
  const picks = [];
  const field = new DateInput({
    ...opts,
    onSelect: (r) => picks.push('iso' in r ? r.iso : [r.start, r.end])
  }).mount(host.querySelector('.slot') ?? host);
  live.push(field);
  return { host, field, picks, input: host.querySelector('.hdp-input') };
}

// ===== Mask =====

test('mask: separators, clamping, and unpadded days', () => {
  assert.equal(maskDate('10'), '10/');
  assert.equal(maskDate('1006'), '10/06/');
  assert.equal(maskDate('10062026'), '10/06/2026');
  assert.equal(maskDate('1/'), '01/');
  assert.equal(maskDate('45132026'), '31/12/2026');
  assert.equal(maskDate('abc'), '');
  assert.equal(maskDate('10/06/2026 0930', 5), '10/06/2026 09:30');
});

test('mask: editing one part never moves digits into another', () => {
  assert.equal(maskDate('2/06/2026'), '2/06/2026');
  assert.equal(maskDate('/06/2026'), '/06/2026');
});

test('parsing: day-first and ISO, with or without a time; impossible dates are refused', () => {
  assert.deepEqual(parseDateText('1/6/2026'), { date: '2026-06-01', time: '' });
  assert.deepEqual(parseDateText('01.06.2026 9:30'), { date: '2026-06-01', time: '09:30:00' });
  assert.deepEqual(parseDateText('2026-06-01T09:30'), { date: '2026-06-01', time: '09:30:00' });
  assert.equal(parseDateText('31/02/2026'), null);
  assert.equal(parseDateText('01/06/2026 25:00'), null);
});

// ===== Typing =====

test('deleting works through the separators, and an emptied field means no value', () => {
  const { input, picks } = setup({ ...G, value: '2026-06-10' });
  type(input, '10/06', 'deleteContentBackward');
  assert.equal(input.value, '10/06', 'the slash is not put back while deleting');
  type(input, '', 'deleteContentBackward');
  input.dispatchEvent(new window.Event('blur'));
  assert.deepEqual(picks, ['']);
});

test('text that is not a date is restored on leaving the field', () => {
  const { input, picks } = setup({ ...G, value: '2026-06-10' });
  type(input, '31/02/2026');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  input.dispatchEvent(new window.Event('blur'));
  assert.equal(input.value, '10/06/2026');
  assert.equal(input.hasAttribute('aria-invalid'), false);
  assert.deepEqual(picks, []);
});

test('typing a day keeps the time; a typed time is taken', () => {
  const { input, picks } = setup({ ...G, time: true, value: '2026-06-10T17:45' });
  assert.equal(input.value, '10/06/2026 17:45');
  type(input, '12/06/2026');
  type(input, '12/06/2026 09:30');
  assert.deepEqual(picks, ['2026-06-12T17:45', '2026-06-12T09:30']);
});

test('typed and pasted dates outside [min, max] are refused', () => {
  const { input, picks } = setup({ ...G, min: '2026-06-05', max: '2026-06-20' });
  type(input, '25/06/2026');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  paste(input, '2026-07-01');
  assert.deepEqual(picks, []);
});

// ===== Pasting =====

test('paste into a range field: both dates (sorted), never a single one', () => {
  const { input, picks } = setup({ ...G, mode: 'range', value: { start: '2026-06-10', end: '2026-06-20' } });
  paste(input, '01/07/2026');
  assert.deepEqual(picks, []);
  paste(input, '20/07/2026 – 01/07/2026');
  assert.deepEqual(picks, [['2026-07-01', '2026-07-20']]);
  assert.equal(input.value, '01/07/2026 – 20/07/2026');
});

test('paste into a Hebrew field shows the Hebrew date', () => {
  const { input, picks } = setup();
  paste(input, '10/06/2026');
  assert.deepEqual(picks, ['2026-06-10']);
  assert.match(input.value, /סיון/);
});

test('paste at month precision is snapped to the first of the month', () => {
  const { input, picks } = setup({ ...G, precision: 'month' });
  paste(input, '10/06/2026');
  assert.deepEqual(picks, ['2026-06-01']);
  assert.equal(input.value, '06/2026');
});

// ===== Keyboard and focus =====

test('a Hebrew field cannot be edited from the keyboard', () => {
  const { input, picks } = setup({ value: '2026-06-10' });
  for (const k of ['Backspace', 'Delete', 'a', '1']) {
    assert.equal(key(input, k).defaultPrevented, true, k);
  }
  const e = new window.InputEvent('beforeinput', { inputType: 'deleteContentBackward', cancelable: true });
  input.dispatchEvent(e);
  assert.equal(e.defaultPrevented, true);
  assert.deepEqual(picks, []);
});

test('Enter in a closed Hebrew field is left to the form', () => {
  const { input } = setup();
  assert.equal(key(input, 'Enter').defaultPrevented, false);
  const e = new window.InputEvent('beforeinput', { inputType: 'insertLineBreak', cancelable: true });
  input.dispatchEvent(e);
  assert.equal(e.defaultPrevented, false);
});

test('focusing the field opens the calendar and leaves focus on the field', () => {
  const { input } = setup();
  input.focus();
  assert.equal(popups().length, 1);
  assert.equal(document.activeElement, input);
});

test('leaving the field closes the calendar, so only one is ever open', async () => {
  const a = setup();
  const b = setup();
  a.input.focus();
  await tick();
  b.input.focus();
  assert.equal(popups().length, 1);
});

test('Escape returns to the field without opening it again', () => {
  const { input } = setup();
  input.click();
  assert.ok(document.activeElement.classList.contains('hdp-cal'));
  key(document.activeElement, 'Escape');
  assert.equal(popups().length, 0);
  assert.equal(document.activeElement, input);
});

test('arrows on a focused Hebrew field move the calendar; Enter picks', () => {
  const { input, picks } = setup({ value: '2026-06-10' });
  input.focus();
  key(input, 'ArrowLeft');
  key(document.activeElement, 'Enter');
  assert.deepEqual(picks, ['2026-06-11']);
  assert.equal(popups().length, 0);
});

// ===== Mouse targets =====

test('openOnInputClick:false — the calendar icon still opens (and closes) it', () => {
  const { host, input } = setup({ ...G, openOnInputClick: false });
  input.click();
  assert.equal(popups().length, 0);
  const icon = host.querySelector('.hdp-cal-icon');
  icon.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(popups().length, 1);
  icon.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(popups().length, 0);
});

// ===== Runtime updates =====

test('the caller\'s onClose is called, with the reason', () => {
  const reasons = [];
  const { input, field } = setup({ ...G, onClose: (r) => reasons.push(r) });
  input.click();
  field.close();
  assert.deepEqual(reasons, ['api']);
});

test('setDisabled blocks and unblocks the field', () => {
  const { host, field, input } = setup({ value: '2026-06-10' });
  input.click();
  field.setDisabled(true);
  assert.equal(popups().length, 0);
  assert.equal(input.disabled, true);
  assert.equal(host.querySelector('.hdp-clear').classList.contains('is-shown'), false);
  field.setDisabled(false);
  field.open();
  assert.equal(popups().length, 1);
});

test("lang 'auto' re-writes the field text when the page language changes", async () => {
  const { input } = setup({ lang: 'auto', value: '2026-06-10' });
  assert.match(input.value, /סיון/);
  document.documentElement.lang = 'en';
  await tick();
  assert.match(input.value, /Sivan/);
});

test("the inner field's native change event stays inside", () => {
  const { host, input } = setup(G);
  let seen = 0;
  host.addEventListener('change', () => seen++);
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(seen, 0);
});

// ===== attach() — an existing field (used by the Filament plugin) =====

test('attach() drives existing elements and leaves them in place on destroy', () => {
  const host = hostEl('<div class="box"><button type="button" class="go">x</button><input><button type="button" class="no">x</button></div>');
  const [box, go, input, no] = ['.box', '.go', 'input', '.no'].map((s) => host.querySelector(s));
  const picks = [];
  const field = new DateInput({ ...G, value: '2026-06-10', onSelect: (r) => picks.push(r.iso) })
    .attach({ anchor: box, trigger: go, input, clear: no });
  live.push(field);
  assert.equal(input.value, '10/06/2026');
  go.click();
  assert.equal(popups().length, 1);
  no.click();
  assert.deepEqual(picks, ['']);
  assert.equal(input.value, '');
  field.destroy();
  assert.ok(input.isConnected);
  go.click();
  assert.equal(popups().length, 0, 'handlers are gone');
});

// ===== The field's own attributes =====

test('name, id, required, autocomplete and inputAttrs land on the input, and change in place', () => {
  const { host, field, input } = setup({ name: 'from', id: 'd1', required: true, inputAttrs: { 'data-x': 1, class: 'mine', hidden: false, 'aria-busy': false } });
  const attr = (n) => input.getAttribute(n);
  assert.deepEqual([attr('name'), attr('id'), attr('required'), attr('autocomplete'), attr('data-x'), attr('hidden'), attr('aria-busy')],
    ['from', 'd1', '', 'off', '1', null, 'false']);
  assert.equal(input.className, 'hdp-input mine');
  input.focus();
  field.update({ required: false, autocomplete: 'bday', inputAttrs: { 'aria-invalid': true } });
  assert.deepEqual([attr('required'), attr('autocomplete'), attr('data-x'), attr('aria-invalid')], [null, 'bday', null, 'true']);
  assert.equal(input.className, 'hdp-input');
  field.setValue('2026-06-10');
  assert.equal(attr('aria-invalid'), 'true', "the app's own mark stays");
  assert.equal(popups().length, 1, 'the popup is still open');
  assert.equal(host.querySelector('.hdp-input'), input);
});

test('attach() keeps the attributes the page gave its input', () => {
  const box = hostEl('<input id="page" name="n" class="c" placeholder="p">');
  const input = box.firstChild;
  const field = new DateInput(G).attach({ anchor: box, input });
  live.push(field);
  field.update({ disabled: false });
  assert.deepEqual(['id', 'name', 'class', 'placeholder'].map((n) => input.getAttribute(n)), ['page', 'n', 'c', 'p']);
});

test('the field says whether its calendar is open, and which one it is', () => {
  const { field, input } = setup();
  assert.equal(input.getAttribute('role'), 'combobox');
  assert.equal(input.getAttribute('aria-expanded'), 'false');
  field.open();
  assert.equal(input.getAttribute('aria-expanded'), 'true');
  assert.equal(input.getAttribute('aria-controls'), popups()[0].id);
  field.close();
  assert.equal(input.getAttribute('aria-expanded'), 'false');
  assert.equal(input.hasAttribute('aria-controls'), false);
});

test('only a typeable field asks for an on-screen keyboard', () => {
  assert.equal(setup(G).input.inputMode, 'numeric');
  assert.equal(setup({ ...G, allowInput: false }).input.inputMode, 'none');
  assert.equal(setup().input.inputMode, 'none');
});

test('readonly: focusable, but nothing opens, clears, types or pastes', () => {
  const { host, field, input, picks } = setup({ ...G, value: '2026-06-10', readonly: true });
  assert.deepEqual([input.readOnly, input.disabled], [true, false]);
  input.focus();
  input.click();
  key(input, 'ArrowDown');
  host.querySelector('.hdp-cal-icon').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(popups().length, 0);
  assert.equal(host.querySelector('.hdp-clear').classList.contains('is-shown'), false);
  assert.equal(paste(input, '11/06/2026').defaultPrevented, false);
  assert.deepEqual(picks, []);
  field.setReadonly(false);
  field.open();
  assert.equal(popups().length, 1);
});

// ===== Events, limits, values =====

test('onOpen, onClear and onRangeStart', () => {
  const log = [];
  const { host, field, input } = setup({
    ...G, mode: 'range', value: { start: '2026-06-10', end: '2026-06-20' }, rangeBehavior: 'restart',
    onOpen: () => log.push('open'), onClear: () => log.push('clear'), onClose: (r) => log.push(r), onRangeStart: (d) => log.push(d)
  });
  input.click();
  document.querySelector('.hdp-popup .hdp-cell[data-iso="2026-06-12"]').click();
  assert.equal(input.value, '10/06/2026 – 20/06/2026', 'the field keeps the last whole range');
  field.close();
  host.querySelector('.hdp-clear').click();
  field.open();
  [...document.querySelectorAll('.hdp-popup .hdp-btn')].find((b) => b.textContent === 'נקה').click();
  assert.deepEqual(log, ['open', '2026-06-12', 'api', 'clear', 'open', 'select'], 'clearing an empty field is not reported');
});

test('blocked days cannot be typed or pasted', () => {
  const { input, picks } = setup({ ...G, isDateDisabled: (iso) => iso === '2026-06-13', disabledDates: ['2026-06-14'] });
  type(input, '13/06/2026');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  paste(input, '2026-06-14');
  assert.deepEqual(picks, []);
  type(input, '15/06/2026');
  assert.deepEqual(picks, ['2026-06-15']);
});

test('a Date value is shown by its local day', () => {
  const { field, input } = setup({ ...G, value: new Date(2026, 5, 10, 0, 30) });
  assert.equal(input.value, '10/06/2026');
  field.setValue(new Date(2026, 5, 11, 23, 30));
  assert.equal(input.value, '11/06/2026');
  assert.equal(field.getValue(), '2026-06-11');
});

test('a field in a modal opens its popup inside it', () => {
  const { input } = setup({ value: '2026-06-10' }, '<dialog open><p class="slot"></p></dialog>');
  input.click();
  assert.equal(popups()[0].parentElement, document.querySelector('dialog'));
});

test("a press outside that goes on to the field — on its <label> — does not open the popup again", () => {
  const { input } = setup();
  input.focus();
  assert.equal(popups().length, 1);
  // The press lands on the label: the popup closes, and then the label focuses and
  // clicks its field, all as one press.
  document.body.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  assert.equal(popups().length, 0);
  input.blur();
  input.focus();
  input.click();
  assert.equal(popups().length, 0);
  // the next press is a new one
  input.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
  input.click();
  assert.equal(popups().length, 1);
});

test('a digit or a Hebrew letter typed on the field goes to the calendar (a year, in the years view)', () => {
  const { input } = setup({ value: '2026-06-10' });
  input.focus();
  document.querySelectorAll('.hdp-popup .hdp-title .hdp-pill')[1].click();
  for (const k of 'תשצ') key(input, k);
  assert.equal(document.querySelector('.hdp-popup .hdp-mycell.is-cursor').textContent, 'תש״צ');
  assert.equal(input.value, 'כ״ה סיון תשפ״ו', 'the text is not edited');
});
