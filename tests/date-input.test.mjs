// DOM tests for DateInput (jsdom): the iconOnly trigger and the allowInput
// (free-typing) toggle. Skipped when jsdom isn't installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';

let JSDOM = null;
try {
  ({ JSDOM } = await import('jsdom'));
} catch {
  test('DateInput DOM (skipped — jsdom not installed)', { skip: true }, () => {});
}

if (JSDOM) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Event = dom.window.Event;
  globalThis.CustomEvent = dom.window.CustomEvent;
  globalThis.MouseEvent = dom.window.MouseEvent;
  globalThis.getComputedStyle = dom.window.getComputedStyle;
  globalThis.KeyboardEvent = dom.window.KeyboardEvent;

  const { DateInput } = await import('../lib-cjs/core/index.js');

  const mount = (opts) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    let result = null;
    const field = new DateInput({ ...opts, onSelect: (r) => (result = r) }).mount(host);
    return { host, field, get: () => result };
  };

  test('iconOnly renders only a calendar button — no text field', () => {
    const { host } = mount({ iconOnly: true, calendar: 'gregorian', displayCalendar: 'gregorian' });
    assert.ok(host.querySelector('.hdp-icon-btn'), 'icon button should render');
    assert.equal(host.querySelector('.hdp-input'), null, 'no text input in icon-only mode');
    assert.equal(host.querySelector('.hdp-clear'), null, 'no clear button in icon-only mode');
  });

  test('iconOnly button opens the picker popup on click', () => {
    const { host } = mount({ iconOnly: true, calendar: 'gregorian' });
    assert.equal(document.querySelector('.hdp-popup'), null, 'closed before click');
    host.querySelector('.hdp-icon-btn').click();
    assert.ok(document.querySelector('.hdp-popup'), 'popup opens after clicking the icon');
  });

  test('iconOnly reflects a chosen value via title + is-selected', () => {
    const { host, field } = mount({ iconOnly: true, calendar: 'gregorian', displayCalendar: 'gregorian' });
    const btn = host.querySelector('.hdp-icon-btn');
    assert.equal(btn.classList.contains('is-selected'), false);
    field.setValue('2026-06-10');
    assert.ok(btn.classList.contains('is-selected'), 'trigger marks a chosen value');
    assert.ok(btn.getAttribute('title'), 'title shows the formatted value');
  });

  test('allowInput (default) — typing a full Gregorian date commits it', () => {
    const { host, get } = mount({ calendar: 'gregorian', displayCalendar: 'gregorian' });
    const input = host.querySelector('.hdp-input');
    assert.ok(input, 'text field renders');
    input.value = '10/06/2026';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(get()?.iso, '2026-06-10', 'typed date commits');
  });

  test('allowInput:false — typing does not commit (click-to-open only)', () => {
    const { host, get } = mount({ allowInput: false, calendar: 'gregorian', displayCalendar: 'gregorian' });
    const input = host.querySelector('.hdp-input');
    input.value = '10/06/2026';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(get(), null, 'typing is inert when allowInput is off');
  });
}
