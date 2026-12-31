// The framework wrappers, compiled from source and run in jsdom. (Angular and
// Svelte need their own compilers — scripts/check-dist.mjs covers their build.)
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { document, hostEl, reset, popups, day, type, tick } from './_dom.mjs';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createApp, h, ref, nextTick } from 'vue';
import * as ReactWrapper from '../lib-cjs/react/index.js';
import * as VueWrapper from '../lib-cjs/vue/index.js';
import webcomponent from '../lib-cjs/webcomponent/index.js';

const ReactPicker = ReactWrapper.HebrewDatePicker;
const VuePicker = VueWrapper.HebrewDatePicker;
let cleanup = [];
afterEach(() => {
  cleanup.forEach((f) => f());
  cleanup = [];
  reset();
});

const G = { calendar: 'gregorian', displayCalendar: 'gregorian' };
const LOOK = {
  lang: 'en', rounded: true, outsideDays: false, headerBorder: false,
  gregorianMonthFormat: 'number', hebrewMonthFormat: 'number', hebrewMonthNumbering: 'nisan'
};
function assertLook(root) {
  const panel = root.querySelector('.hdp');
  assert.equal(panel.dir, 'ltr');
  assert.ok(panel.classList.contains('hdp-rounded'));
  assert.ok(panel.classList.contains('hdp-head-plain'));
  assert.equal(root.querySelector('.is-outside'), null);
  assert.equal(root.querySelector('.hdp-pill').textContent, '06');
  assert.match(root.querySelector('.hdp-sub').textContent, /^03 – 04 /, 'Sivan - Tamuz, from Nisan');
}

// ===== React =====

function renderReact(component) {
  const host = hostEl();
  const root = createRoot(host);
  const render = (c) => act(() => root.render(c));
  cleanup.push(() => act(() => root.unmount()));
  render(component);
  return { host, render };
}

test('React: an inline onChange does not close a range mid-selection', () => {
  const seen = [];
  function App() {
    const [value, setValue] = React.useState(null);
    return React.createElement(ReactPicker, {
      ...G, mode: 'range', value, onChange: (v) => { seen.push(v); setValue(v); }
    });
  }
  const { host } = renderReact(React.createElement(App));
  act(() => host.querySelector('.hdp-input').click());
  const cells = () => document.querySelectorAll('.hdp-popup .hdp-cal')[0].querySelectorAll('.hdp-cell:not(.is-outside)');
  act(() => cells()[4].click());
  assert.equal(popups().length, 1, 'still open after the first day');
  act(() => cells()[8].click());
  assert.ok(seen.at(-1).start && seen.at(-1).end);
});

test('React: appearance props reach the picker, disabled updates in place', () => {
  const el = (props) => React.createElement(ReactPicker, { ...G, inline: true, value: '2026-06-10', ...props });
  const { host, render } = renderReact(el(LOOK));
  assertLook(host);
  const panel = host.querySelector('.hdp');
  render(el({ ...LOOK, disabled: true }));
  assert.equal(host.querySelector('.hdp'), panel, 'not rebuilt');
  assert.ok(panel.classList.contains('hdp-disabled'));
});

// ===== Month formats as attributes =====

test('Web Component: the month formats are attributes', () => {
  const host = hostEl();
  host.innerHTML = '<hebrew-date-picker calendar="hebrew" value="2027-04-22" hebrew-month-format="number" hebrew-month-numbering="nisan" gregorian-month-format="number-name"></hebrew-date-picker>';
  assert.equal(host.querySelector('.hdp-pill').textContent, '01');
  assert.equal(host.querySelector('.hdp-sub').textContent, '04 אפר – 05 מאי 2027');
  host.firstElementChild.setAttribute('month-leading-zero', 'false');
  assert.equal(host.querySelector('.hdp-pill').textContent, '1');
  host.firstElementChild.removeAttribute('month-leading-zero');
  host.firstElementChild.setAttribute('hebrew-month-format', 'number-name');
  assert.equal(host.querySelector('.hdp-pill').textContent, '01 ניסן');
});

// ===== Vue =====

function mountVue(props, initial = null) {
  const host = hostEl();
  const value = ref(initial);
  const extra = ref({});
  const app = createApp({
    setup: () => () => h(VuePicker, {
      ...props, ...extra.value, modelValue: value.value, 'onUpdate:modelValue': (v) => { value.value = v; }
    })
  });
  app.mount(host);
  cleanup.push(() => app.unmount());
  return { host, value, extra };
}

test('Vue: a v-model echo does not move the calendars of a range', async () => {
  const { host, value } = mountVue({ ...G, mode: 'range', inline: true, emitPartial: true });
  const titles = () => [...host.querySelectorAll('.hdp-title')].map((t) => t.textContent).join();
  const before = titles();
  const right = [...host.querySelectorAll('.hdp-cal')[1].querySelectorAll('.hdp-cell:not(.is-outside)')];
  right[9].click();
  await nextTick();
  assert.equal(titles(), before);
  assert.equal(value.value.start, right[9].dataset.iso);
});

test('Vue: appearance props reach the picker, disabled updates in place', async () => {
  const { host, extra } = mountVue({ ...G, ...LOOK, inline: true }, '2026-06-10');
  assertLook(host);
  extra.value = { disabled: true };
  await nextTick();
  assert.ok(host.querySelector('.hdp').classList.contains('hdp-disabled'));
});

test('Vue: typing survives the v-model echo', async () => {
  const { host, value } = mountVue(G);
  const input = host.querySelector('.hdp-input');
  type(input, '10/06/2026');
  await nextTick();
  assert.equal(value.value, '2026-06-10');
  assert.equal(input.value, '10/06/2026');
});

test('Vue: clearing gives null, for a day and for a range', async () => {
  for (const [mode, initial] of [['single', '2026-06-10'], ['range', { start: '2026-06-10', end: '2026-06-20' }]]) {
    const { host, value } = mountVue({ ...G, mode }, initial);
    host.querySelector('.hdp-clear').click();
    await nextTick();
    assert.strictEqual(value.value, null, mode);
  }
});

test('Vue: one update for a whole range, and the events around it', async () => {
  const log = [];
  const on = (name) => (...a) => log.push([name, ...a]);
  const { host } = mountVue({
    ...G, mode: 'range', rangeBehavior: 'restart', onChange: on('change'), onOpen: on('open'), onClose: on('close'),
    onClear: on('clear'), onRangeStart: on('start')
  }, { start: '2026-06-10', end: '2026-06-10' });
  host.querySelector('.hdp-input').click();
  day(popups()[0], '2026-06-12').click();
  await nextTick();
  day(popups()[0], '2026-06-15').click();
  await nextTick();
  host.querySelector('.hdp-clear').click();
  assert.deepEqual(log.map(([name, a]) => (name === 'change' ? [name, a.start, a.end] : [name, a])), [
    ['open', undefined], ['start', '2026-06-12'], ['change', '2026-06-12', '2026-06-15'], ['close', 'select'],
    ['change', '', ''], ['clear', undefined]
  ]);
});

test('Vue: a preset with the same label and another range is taken, in an open popup', async () => {
  const preset = (iso) => [{ label: 'x', range: () => ({ start: iso, end: iso }) }];
  const { host, extra, value } = mountVue({ ...G, mode: 'range', presets: preset('2026-06-01') });
  host.querySelector('.hdp-input').click();
  const panel = popups()[0];
  extra.value = { presets: preset('2026-06-05') };
  await nextTick();
  assert.equal(popups()[0], panel);
  panel.querySelector('.hdp-preset').click();
  assert.deepEqual({ ...value.value }, { start: '2026-06-05', end: '2026-06-05' });
});

test('Vue: aria-* and id go to the input, class and data-* stay around it, all in place', async () => {
  const { host, extra } = mountVue({ ...G, id: 'when', 'aria-label': 'Date', class: 'wide', 'data-t': '1' });
  const [root, input] = [host.firstElementChild, host.querySelector('.hdp-input')];
  assert.deepEqual([input.id, input.getAttribute('aria-label')], ['when', 'Date']);
  assert.deepEqual([root.className, root.dataset.t, root.id, root.hasAttribute('aria-label')], ['hdp-input-host wide', '1', '', false]);
  input.click();
  extra.value = { 'aria-label': 'Other', placeholder: '?', readonly: false };
  await nextTick();
  await nextTick();
  assert.deepEqual([input.getAttribute('aria-label'), input.placeholder], ['Other', '?']);
  assert.equal(host.querySelector('.hdp-input'), input);
  assert.equal(popups().length, 1);
});

test('Vue: a Date model is accepted', () => {
  assert.equal(mountVue(G, new Date(2026, 5, 10, 0, 30)).host.querySelector('.hdp-input').value, '10/06/2026');
});

test('React: inline functions and attributes change in place; clearing gives null', () => {
  const seen = [];
  const el = (iso, extra) => React.createElement(ReactPicker, {
    ...G, mode: 'range', value: { start: '2026-06-10', end: '2026-06-12' }, onChange: (v) => seen.push(v),
    presets: [{ label: 'x', range: () => ({ start: iso, end: iso }) }], isDateDisabled: (d) => d === iso, 'aria-label': iso, ...extra
  });
  const { host, render } = renderReact(el('2026-06-01'));
  const input = host.querySelector('.hdp-input');
  act(() => input.click());
  render(el('2026-06-05'));
  assert.equal(popups().length, 1);
  assert.equal(input.getAttribute('aria-label'), '2026-06-05');
  assert.ok(day(popups()[0], '2026-06-05').classList.contains('is-disabled'));
  assert.equal(popups()[0].querySelector('.hdp-preset').disabled, true, 'its only day is blocked');
  render(el('2026-06-05', { readonly: true }));
  assert.equal(popups().length, 0);
  render(el('2026-06-05'));
  act(() => host.querySelector('.hdp-clear').click());
  assert.deepEqual(seen, [null]);
});

// ===== Web Component =====

assert.ok(webcomponent.HebrewDatePickerElement);
const wc = (attrs) => hostEl(`<hebrew-date-picker ${attrs}></hebrew-date-picker>`).firstChild;

test('Web Component: value attribute and property, without a rebuild', () => {
  const el = wc('calendar="gregorian" value="2026-06-10"');
  const panel = el.querySelector('.hdp');
  el.setAttribute('value', '2026-08-03');
  assert.equal(el.querySelector('.is-selected').dataset.iso, '2026-08-03');
  el.value = '2026-08-04';
  assert.equal(el.querySelector('.is-selected').dataset.iso, '2026-08-04');
  assert.equal(el.querySelector('.hdp'), panel);
});

test('Web Component: one change event, with the result in detail', async () => {
  const el = wc('calendar="gregorian" value="2026-06-10"');
  const seen = [];
  el.addEventListener('change', (e) => seen.push(e.detail));
  day(el, '2026-06-15').click();
  assert.deepEqual(seen, [{ iso: '2026-06-15', type: 'gregorian' }]);
  await tick();
});

test('Web Component: inline="false" / icon-only render a field; ranges as JSON', () => {
  const range = wc(`inline="false" display-calendar="gregorian" mode="range" placeholder="?" value='{"start":"2026-06-10","end":"2026-06-20"}'`);
  assert.equal(range.querySelector('.hdp-input').value, '10/06/2026 – 20/06/2026');
  assert.equal(range.querySelector('.hdp-input').placeholder, '?');
  range.setAttribute('disabled', '');
  assert.equal(range.querySelector('.hdp-input').disabled, true);
  assert.ok(wc('icon-only').querySelector('.hdp-icon-btn'));
});

test('Web Component: field attributes, properties, and events that do not bubble', () => {
  const el = wc('inline="false" calendar="gregorian" display-calendar="gregorian" mode="range" name="n" input-id="i" aria-label="A" readonly disabled-dates="2026-06-10, 2026-06-11" z-index="7"');
  const input = el.querySelector('.hdp-input');
  assert.deepEqual([input.name, input.id, input.getAttribute('aria-label'), input.readOnly], ['n', 'i', 'A', true]);
  el.removeAttribute('readonly');
  assert.equal(el.querySelector('.hdp-input'), input, 'not rebuilt');
  el.presets = [{ label: 'x', range: { start: '2026-06-10', end: '2026-06-12' } }];
  const log = [];
  for (const type of ['open', 'close', 'clear', 'range-start']) {
    el.addEventListener(type, (e) => log.push([type, e.detail]));
    el.parentElement.addEventListener(type, () => log.push('bubbled'));
  }
  input.click();
  assert.equal(popups()[0].style.getPropertyValue('--hdp-z-index'), '7');
  popups()[0].querySelector('.hdp-preset').click();
  assert.deepEqual({ ...el.value }, { start: '2026-06-12', end: '2026-06-12' }, 'blocked days are cut off');
  el.querySelector('.hdp-clear').click();
  assert.strictEqual(el.value, null);
  assert.deepEqual(log, [['open', null], ['close', 'select'], ['clear', null]]);
});

test('Web Component: a cleared value stays cleared when the element is moved in the page', () => {
  const el = wc('calendar="gregorian" value="2026-06-10"');
  el.value = null;
  hostEl().appendChild(el);
  assert.equal(el.value, null);
  assert.equal(el.querySelector('.is-selected'), null);
});
