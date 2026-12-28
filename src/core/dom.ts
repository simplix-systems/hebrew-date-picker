// dom.ts - Tiny DOM helpers shared by the picker's parts.

/** Create an element, with a class name. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  return e;
}

/** What Tab can stop on inside a rebuilt control. */
const STOPS = 'button, input, select, [tabindex="0"]';

/** Rebuild a control's content and put the keyboard focus back on the control at
 * the same place: a rebuild removes the focused element, the next Tab would then
 * leave the popup, and that closes it. */
export function rebuildKeepingFocus(wrap: HTMLElement, build: () => void): void {
  const active = (wrap.getRootNode() as Document | ShadowRoot).activeElement;
  const at = active ? [...wrap.querySelectorAll(STOPS)].indexOf(active) : -1;
  build();
  if (at >= 0) wrap.querySelectorAll<HTMLElement | SVGElement>(STOPS)[at]?.focus({ preventScroll: true });
}
