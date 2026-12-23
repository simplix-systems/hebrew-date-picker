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
const LOOK = { lang: 'en', rounded: true, outsideDays: false, headerBorder: false };
function assertLook(root) {
  const panel = root.querySelector('.hdp');
  assert.equal(panel.dir, 'ltr');
  assert.ok(panel.classList.contains('hdp-rounded'));
  assert.ok(panel.classList.contains('hdp-head-plain'));
  assert.equal(root.querySelector('.is-outside'), null);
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
  const { host, value } = mountVue({ ...G, mode: 'range', inline: true });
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
