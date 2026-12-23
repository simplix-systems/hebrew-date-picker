// Shared jsdom page for the DOM tests: installs the browser globals the library
// uses. Import it BEFORE the library.
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
export const window = dom.window;
export const document = window.document;

globalThis.window = window;
for (const key of [
  'document', 'Node', 'Element', 'HTMLElement', 'SVGElement', 'navigator', 'customElements', 'getComputedStyle', 'MutationObserver',
  'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'FocusEvent'
]) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
}
// React's act() environment flag.
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/** jsdom has no layout, so a visible element needs a box for the Tab logic. */
window.HTMLElement.prototype.getClientRects = function () {
  return this.isConnected ? [{}] : [];
};

export const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

export function hostEl(html = '') {
  const el = document.createElement('div');
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}

/** Remove everything a test left behind. */
export function reset() {
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('lang');
}

export const popups = () => document.querySelectorAll('.hdp-popup');

export const key = (el, k, init = {}) => {
  const e = new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(e);
  return e;
};

export const press = (el) => el.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));

/** Type into a field the way a browser reports it. */
export function type(input, text, inputType = 'insertText') {
  input.value = text;
  input.setSelectionRange(text.length, text.length);
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType }));
}

export function paste(input, text) {
  const e = new window.Event('paste', { bubbles: true, cancelable: true });
  e.clipboardData = { getData: () => text };
  input.dispatchEvent(e);
  return e;
}

/** The cell of a day inside the month shown (not a neighbour-month day). */
export const day = (root, iso, column = 0) =>
  root.querySelectorAll('.hdp-cal')[column].querySelector(`.hdp-cell[data-iso="${iso}"]:not(.is-outside)`);
