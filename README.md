<div align="center">

# @simplix-systems/hebrew-date-picker

<img src="assets/hero.svg" alt="Hebrew Date Picker — dual Hebrew & Gregorian calendar" width="100%" />

**A beautiful, fully-featured Hebrew & Gregorian date picker.**

Dual calendar · Holidays · Parashat HaShavua · Range selection · Keyboard shortcuts · RTL

<p>
  <a href="https://www.npmjs.com/package/@simplix-systems/hebrew-date-picker"><img alt="npm version" src="https://img.shields.io/npm/v/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130&logo=npm"></a>
  <a href="https://www.npmjs.com/package/@simplix-systems/hebrew-date-picker"><img alt="downloads" src="https://img.shields.io/npm/dm/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130"></a>
  <img alt="minzipped size" src="https://img.shields.io/bundlephobia/minzip/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130&label=size">
  <img alt="zero dependencies" src="https://img.shields.io/badge/dependencies-0-4c5fd8?labelColor=1b2130">
  <a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/npm/l/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130"></a>
</p>

<p>
  <a href="https://simplix-systems.github.io/hebrew-date-picker/"><b>Live demo</b></a>
  &nbsp;·&nbsp; <a href="https://stackblitz.com/github/simplix-systems/hebrew-date-picker/tree/main/examples/stackblitz-vue"><b>Vue on StackBlitz</b></a>
  &nbsp;·&nbsp; <a href="./README.he.md">עברית</a>
  &nbsp;·&nbsp; Vue &nbsp;·&nbsp; Nuxt &nbsp;·&nbsp; React &nbsp;·&nbsp; Svelte &nbsp;·&nbsp; Angular &nbsp;·&nbsp; Web Component
</p>

</div>

---

## Features

- **Two calendars in one** — switch between a Hebrew (`עברי`) and Gregorian (`לועזי`) view with a tab.
- **Real Hebrew calendar** — gematria years and days (`תשפ״ו`, `ט״ו`), leap years (`אדר א׳`/`אדר ב׳`), computed with the calendar's fixed arithmetic, so every browser gives the same date, with **no runtime dependencies** and no data tables to keep up to date.
- **Range mode** — two months side by side; choose a start in one and an end in the other.
- **Month-only mode** — for "choose a month" flows, hide the day grid entirely.
- **Year-only mode** — for "choose a year" flows, show just the year grid.
- **Religious Jewish events** (Torah/rabbinic only — *never* modern State holidays):
  - Holiday highlighting with tooltips (Chanukah, Purim, Tu BiShvat, Pesach, Shavuot, Sukkot, fasts…).
  - **Parashat HaShavua** on every Shabbat, including combined portions (e.g. *Vayakhel-Pekudei*) and festival Shabbatot.
  - Rosh Chodesh and fast-day postponements.
- **Shabbat highlighting**.
- **Keyboard shortcuts** with tooltips on every control.
- **Global config file** — set your defaults once.
- **Themeable** via CSS variables; ships with a dark theme.
- **TypeScript** types for everything.

## Installation

```bash
npm install @simplix-systems/hebrew-date-picker
```

Then import the stylesheet once, anywhere in your app:

```js
import '@simplix-systems/hebrew-date-picker/style.css';
```

---

## Quick start

### Vue 3 / Nuxt 3

```vue
<script setup>
import { HebrewDatePicker } from '@simplix-systems/hebrew-date-picker/vue';
import '@simplix-systems/hebrew-date-picker/style.css';
import { ref } from 'vue';

const date = ref('2026-06-16'); // ISO "YYYY-MM-DD"
</script>

<template>
  <HebrewDatePicker v-model="date" calendar="hebrew" :show-parasha="true" />
</template>
```

> **Nuxt:** the component is browser-only. Either wrap it in `<ClientOnly>` or
> register it in a `~/plugins/hebrew-datepicker.client.ts` plugin (see
> [Global configuration](#global-configuration)).

### React

```tsx
import { useState } from 'react';
import { HebrewDatePicker } from '@simplix-systems/hebrew-date-picker/react';
import '@simplix-systems/hebrew-date-picker/style.css';

export default function App() {
  const [date, setDate] = useState('2026-06-16');
  return <HebrewDatePicker value={date} onChange={(v) => setDate(v)} calendar="hebrew" />;
}
```

### Svelte

```svelte
<script>
  import { HebrewDatePicker } from '@simplix-systems/hebrew-date-picker/svelte';
  import '@simplix-systems/hebrew-date-picker/style.css';
  let date = '2026-06-16';
</script>

<HebrewDatePicker bind:value={date} calendar="hebrew" />
```

### Angular (standalone component)

```ts
import { Component } from '@angular/core';
import { HebrewDatePickerComponent } from '@simplix-systems/hebrew-date-picker/angular';

@Component({
  standalone: true,
  imports: [HebrewDatePickerComponent],
  template: `<hebrew-date-picker [(value)]="date" calendar="hebrew"></hebrew-date-picker>`
})
export class DemoComponent {
  date = '2026-06-16';
}
```

Add `import '@simplix-systems/hebrew-date-picker/style.css';` to your global styles, or to `angular.json` → `styles`.

### Web Component (no framework)

```html
<link rel="stylesheet" href="node_modules/@simplix-systems/hebrew-date-picker/dist/hebrew-datepicker.css" />
<script type="module">
  import '@simplix-systems/hebrew-date-picker/webcomponent'; // registers <hebrew-date-picker>
</script>

<hebrew-date-picker calendar="hebrew" show-parasha highlight-holidays></hebrew-date-picker>
<script>
  document.querySelector('hebrew-date-picker')
    .addEventListener('change', (e) => console.log(e.detail)); // { iso, type } or { start, end, type }
</script>
```

Every option below is an attribute in kebab-case (`show-parasha`, `time-format`, `display-calendar`, `primary-color`…). A boolean attribute is on when present, and off with `="false"`. The element renders the calendar in place; `inline="false"` — or `icon-only` / `allow-input` — renders an input field instead.

A range is written as JSON, `value='{"start":"2026-06-01","end":"2026-06-30"}'`, or set through the `.value` property. Options that aren't text are properties: `.labels`, `.presets`, `.disabledDates`, `.isDateDisabled`, `.inputAttrs`, `.appendTo`. (`disabled-dates="2026-12-25, 2026-12-26"` works too.) See `examples/demo.html` for a full showcase.

**No build tool?** Use the standalone global build with a classic `<script>` (works over `file://`):

```html
<link rel="stylesheet" href="@simplix-systems/hebrew-date-picker/dist/hebrew-datepicker.css" />
<script src="@simplix-systems/hebrew-date-picker/dist/hebrew-datepicker.global.js"></script>
<hebrew-date-picker calendar="hebrew"></hebrew-date-picker>
<!-- window.HebrewDatePicker also exposes DatePicker, setGlobalConfig, etc. -->
```

### Plain JavaScript (the core, no framework)

```js
import { DatePicker } from '@simplix-systems/hebrew-date-picker';
import '@simplix-systems/hebrew-date-picker/style.css';

// Inline:
new DatePicker({ calendar: 'hebrew', showParasha: true,
  onSelect: (r) => console.log(r) }).mount(document.getElementById('cal'));

// Or as a popup anchored to an input:
const input = document.querySelector('#date-input');
input.addEventListener('click', () => {
  new DatePicker({ value: input.value, onSelect: (r) => (input.value = r.iso) }).open(input);
});
```

A ready-made field, as in the wrappers:

```js
import { DateInput } from '@simplix-systems/hebrew-date-picker';

// The complete field (icon, clear button, typing):
new DateInput({ name: 'date', onSelect: (r) => console.log(r) })
  .mount(document.getElementById('field'));

// Or drive a field that is already in the page:
new DateInput({ value: '2026-06-16' }).attach({
  anchor: document.querySelector('.box'),        // the popup lines up with it
  input: document.querySelector('.box input'),
  trigger: document.querySelector('.box .icon'), // opens and closes
  clear: document.querySelector('.box .clear')   // gets is-shown while there is a value
});
```

---

## Options / flags

Every option works as a prop (Vue/React/Svelte/Angular) and as a `DatePicker` constructor option.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `calendar` | `'gregorian' \| 'hebrew'` | `'hebrew'` | Default/primary calendar tab. |
| `mode` | `'single' \| 'range'` | `'single'` | Single date or a start–end range (two calendars). |
| `precision` | `'day' \| 'month' \| 'year'` | `'day'` | `'month'` shows only the month grid (pick whole months); `'year'` shows only the year grid (pick whole years). |
| `inline` | `boolean` | `false` (Web Component: `true`) | Render the calendar in place, or an input field that opens it as a popup. |
| `disabled` | `boolean` | `false` | Show the value without letting it be changed. Can be switched at any time. |
| `readonly` | `boolean` | `false` | Like `disabled`, but the field can still be focused and copied from, and an inline calendar can still be browsed. |
| `value` | `string \| Date \| { start, end } \| null` | `null` | The value. ISO `"YYYY-MM-DD"`, with an optional time (`T` or a space); a `Z` / `+03:00` value and a `Date` are shown in local time. Object in range mode. What comes back is always ISO strings, or `null` when empty. |
| `min` / `max` | `string \| null` | `null` | Earliest / latest selectable date (ISO) — for clicking, the keyboard, typing, pasting, “Today” and the presets alike. |
| `disabledDates` | `Array<string \| { start, end }>` | — | Days, or spans of days, that can't be picked. |
| `isDateDisabled` | `(iso) => boolean` | — | The same as a rule, see [Blocking days](#blocking-days). |
| `highlightShabbat` | `boolean` | `true` | Tint Saturdays. |
| `highlightHolidays` | `boolean` | `true` | Mark religious holidays + show tooltips. |
| `showParasha` | `boolean` | `true` | Show the weekly Torah portion on Shabbat. |
| `outsideDays` | `boolean` | `true` | Show the previous/next month's days in the grid (greyed, still selectable). |
| `showTooltips` | `boolean` | `true` | Show keyboard-shortcut tooltips on controls. |
| `diaspora` | `boolean` | `false` | Diaspora (chutz la'aretz) custom: 2-day Yom Tov + Diaspora parashot. |
| `displayCalendar` | `'hebrew' \| 'gregorian'` | `'hebrew'` | Calendar shown in the input after selection (popup/input modes). |
| `time` | `boolean` | `false` | Add a time picker. Committed values become `"YYYY-MM-DDTHH:mm"` (per endpoint in range mode). |
| `seconds` | `boolean` | `false` | Also pick seconds (`"YYYY-MM-DDTHH:mm:ss"`). Requires `time`. |
| `timeFormat` | `'12' \| '24'` | `'24'` | 12- or 24-hour clock. |
| `timeStyle` | `'native' \| 'dropdown' \| 'stepper' \| 'clock'` | `'dropdown'` | `native` = the device/OS time picker; `dropdown` = select menus; `stepper` = up/down steppers; `clock` = analog clock dial. (`normal`→dropdown, `mobile`→clock still accepted.) |
| `lang` | `'he' \| 'en' \| 'auto'` | `'he'` | UI language: labels, month names and direction; `labels` still override. `'auto'` follows the page — the nearest `lang` attribute, then `<html lang>`, else Hebrew — and keeps following when it changes. |
| `locale` | `string` | by `lang` | Locale of the month names and the previews (`'he-IL'`, `'en-US'`, `'fr'`…). |
| `gregorianMonthFormat` | `'name' \| 'number' \| 'number-name'` | `'name'` | How the Gregorian months are written in the calendar, see [Month formats](#month-formats). |
| `hebrewMonthFormat` | `'name' \| 'number' \| 'number-name'` | `'name'` | The same for the Hebrew months, set separately. |
| `hebrewMonthNumbering` | `'tishrei' \| 'nisan'` | `'tishrei'` | Which Hebrew month is number 1. |
| `monthLeadingZero` | `boolean` | `true` | Month numbers below 10 with a leading zero: `true` gives 02 / 02 Feb, `false` gives 2 / 2 Feb. For both calendars. |
| `rounded` | `boolean` | `false` | Circular day cells instead of square. |
| `headerBorder` | `boolean` | `true` | Draw a border around the header nav arrows and month/year pills. Set `false` for a borderless header (nothing else changes). |
| `primaryColor` | `string` | — | Accent color for the confirm button & selected day (any CSS color). |
| `theme` | `'light' \| 'dark' \| 'auto'` | `'light'` | Color theme. `'auto'` follows the OS/browser preference. |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Overall picker size. |
| `compact` | `boolean` | `false` | Minimal layout: hides the secondary date, subtitle and preview. |
| `closeOnSelect` | `boolean` | `true` | Close the popup when a day is picked (ignored when `time` is on — confirm with OK). |
| `rangeBehavior` | `'adjust' \| 'restart'` | `'adjust'` | Range mode: what a click does once the range is complete. `'adjust'` moves the start (in the start calendar) or the end (in the end calendar). `'restart'` starts a new range, and the next click completes it. |
| `singleDayRange` | `boolean` | `false` | Range mode: closing after one click takes that day as both start and end. Otherwise an unfinished range is dropped. `Esc` always drops it. |
| `closeOnAdjust` | `boolean` | same as `closeOnSelect` | Range mode with `rangeBehavior: 'adjust'`: close the popup after a click that moved one end of a complete range. `false` keeps it open, so both ends can be moved before OK. |
| `emitPartial` | `boolean` | `false` | Range mode: also report a range with only one day so far, as `{ start, end: '' }`. |
| `presets` | `boolean \| RangePreset[]` | `false` | Range mode: quick-range sidebar (today, yesterday, last 7/30 days, this/last month, this/last year + custom). "This month" / "last month/year" are full Hebrew/civil spans (on the Hebrew tab: 1 Tishrei → 29 Elul); "this year" is a rolling window — same day one year back → today. Pass an array of `{ label, range }` to customize. |
| `iconOnly` | `boolean` | `false` | Input mode: render just a calendar-icon button instead of a text field (a trigger, no visible/typed value). |
| `allowInput` | `boolean` | `true` | Input mode: allow free date typing in the field (only ever applies to a Gregorian day, single). When on, clicking the field opens the picker with the caret ready and keeps the field visible; `false` = click-to-open only. |
| `openOnInputClick` | `boolean` | `true` | Input mode, Gregorian display: `false` = only the calendar icon opens the picker. |
| `name`, `id`, `autocomplete`, `required`, `placeholder` | | `autocomplete`: `'off'` | Input mode: attributes of the field itself, so `<label for>` works. A form submits the text as shown, not the ISO value. In Angular and the Web Component the id is `inputId` / `input-id`. |
| `inputAttrs` | `object` | — | Input mode: any other attribute of the field, e.g. `{ 'aria-describedby': 'hint' }`. In Vue and React, `aria-*` attributes go to the field by themselves. |
| `appendTo` | `HTMLElement \| string` | the page, or the dialog around the field | Popup: where it is added (an element or a selector). |
| `zIndex` | `number` | `9999` | Popup: its `z-index`. For all of them at once: `setGlobalConfig({ zIndex })`, or `--hdp-z-index` on `:root`. |
| `labels` | `Partial<PickerLabels>` | — | Override any visible text (see below). |

**Events / binding**

| | Value | Range started | Cleared | Opened | Closed |
| --- | --- | --- | --- | --- | --- |
| Vue | `v-model`, `@change` (the result) | `@range-start` | `@clear` | `@open` | `@close` |
| React | `onChange(value, result)` | `onRangeStart` | `onClear` | `onOpen` | `onClose` |
| Svelte | `bind:value`, `on:change` | `on:rangeStart` | `on:clear` | `on:open` | `on:close` |
| Angular | `[(value)]` or `formControlName`, `(change)` | `(rangeStart)` | `(clear)` | `(open)` | `(close)` |
| Web Component | `.value`, `change` | `range-start` | `clear` | `open` | `close` |
| Core | `onSelect(result)` | `onRangeStart` | `onClear` | `onOpen` | `onClose` |

- The value is an ISO string, `{ start, end }` in range mode, or `null` when it was cleared.
- The **result** is `{ iso, type }`, or `{ start, end, type }` for a range (empty strings when cleared), where `type` is the calendar that was active.
- A range is reported once, when both days are picked. "Range started" gives the first day.
- "Closed" gives the reason: `'select'`, `'escape'`, `'tab'`, `'outside'` or `'api'`.

**Methods of the core classes**

| Method | `DatePicker` | `DateInput` | |
| --- | --- | --- | --- |
| `mount(element)` | yes | yes | Put the calendar / the field in the page. |
| `attach({ anchor, input, … })` | | yes | Drive a field that is already in the page. |
| `open()` | `open(anchor)` | yes | Open the popup, beside `anchor`. |
| `close()` | yes | yes | Close it. |
| `opened` (property) | yes | | Whether the popup is open. |
| `getValue()` | the result, `{ iso, type }` | the ISO value, or `null` | The current value. |
| `setValue(value)` | yes | yes | Change it, without an event. |
| `setDisabled(on)`, `setReadonly(on)` | yes | yes | Switch these states. |
| `update({ … })` | yes | yes | Change `presets`, `disabledDates`, `isDateDisabled`, `appendTo`, `zIndex` and the field's attributes without closing an open popup. |
| `setLang(lang)`, `setTheme(theme)` | yes | | Change the language / the color theme. |
| `focus()`, `pressKey(key, shift)` | yes | | Move the focus into the calendar; act on a key there. |
| `refreshContrast()` | yes | | Work out the text color again, after your own CSS changed `--hdp-primary`. |
| `destroy()` | yes | yes | Remove it, with its listeners. |

The wrappers call these by themselves when a prop changes.

`DatePicker` has two more options, for a popup you open from a field of your own. `DateInput` and the wrappers set them by themselves:

- `autoFocus` (default `true`): move the focus into the calendar on opening. `false` leaves the caret in the field.
- `keepAnchorVisible` (default `false`): prefer opening below the field, so it stays in view while typing.

The popup always opens inside the window. Where there is too little room it gets shorter and scrolls inside — opened on the day grid, with the tabs and the buttons in reach — and, to show the whole grid, may slide over its field. A pick that closes the popup leaves it on screen for a moment, fading, with the pick marked (not with `prefers-reduced-motion`).

### Blocking days

```js
import { parseISO, getHoliday } from '@simplix-systems/hebrew-date-picker';

// No Shabbat and no Yom Tov
const isDateDisabled = (iso) => {
  const day = parseISO(iso);
  return day.getDay() === 6 || getHoliday(day)?.type === 'yomtov';
};
```

Blocked days can't be clicked, typed, pasted or picked from the keyboard. A range may pass over them, but can't start or end on one; a preset is shortened to its free part. At month / year precision the rule is asked about the first day of the month / year.

### Month formats

```html
<HebrewDatePicker v-model="date" gregorian-month-format="number-name" hebrew-month-format="number" />
```

| Value | `gregorianMonthFormat` | `hebrewMonthFormat` |
| --- | --- | --- |
| `'name'` (default) | פברואר / February | אייר |
| `'number'` | 02 | 08 |
| `'number-name'` | 02 פבר / 02 Feb | 08 אייר |

- Each option covers its own months wherever the calendar shows them: the header, the month grid, the line under the header, and the preview of a month picker. The text in the field and the value don't change.
- Next to a number, a Gregorian name is short: its first three letters in Hebrew, the locale's short name elsewhere. Hebrew month names stay whole.
- `monthLeadingZero: false` (`:month-leading-zero="false"`) drops the zero: 2, 2 פבר, 2/2026.
- Hebrew months count from Tishrei, in the order of the grid. After Adar they are one higher in a leap year: Nisan is 07, or 08. With `hebrewMonthNumbering: 'nisan'`, Nisan is always 01, Tishrei 07, Adar (and Adar I) 12 and Adar II 13.
- A month shown by its number keeps its full name for screen readers, and as a tooltip in the month grid.

### Month-only example

```html
<HebrewDatePicker v-model="month" precision="month" calendar="hebrew" />
```

### Year-only example

```html
<HebrewDatePicker v-model="year" precision="year" calendar="hebrew" />
```

`precision="year"` opens straight to the year grid and commits as soon as a year
is picked (`iso` is the first day of that year — 1 Jan for Gregorian, 1 Tishrei
for Hebrew).

### Range example

```html
<HebrewDatePicker v-model="range" mode="range" />
<!-- range === { start: "2026-06-01", end: "2026-06-30" }, or null when cleared -->
```

---

## Keyboard shortcuts

| Key | Day grid | Month grid | Year grid |
| --- | --- | --- | --- |
| `← / →` | ± 1 day | ± 1 month | ± 1 year |
| `↑ / ↓` | ± 1 week | ± 1 row | ± 1 row |
| `PageUp` / `PageDown` | ± 1 month (with `Shift`: ± 1 year) | ± 1 year | ± 20-year block |
| `Home` / `End` | first / last of month | Jan / Dec (Tishri / Elul) | block edges |
| `Enter` | pick the marked day | pick the month | pick the year |
| `Esc` | close popup | | |
| `Tab` | next control; after the last one the popup closes and focus moves to the next field | | |

> The arrows follow what you see: in Hebrew (**RTL**) `→` is the *previous* day and `←` the *next* one; in English (LTR) it is the other way around.

**Year grid:** type a year to go to it — four digits (`2027`; on the Hebrew calendar `5787`) or Hebrew letters (`תשפז`, read in the millennium on screen; `התשפז` names the millennium too). `Backspace` removes a character. The mouse wheel turns the 20-year blocks.

**Analog clock (`timeStyle: 'clock'`):** press or drag on the dial for an exact value. With the focus on the dial, `↑ / →` and `↓ / ←` step by 1, `PageUp` / `PageDown` by 5 minutes (6 hours), `Home` / `End` go to the first / last value, and `Enter` moves on from the hours to the minutes. The −/+ stepper under the dial also takes a typed number.

In a field: `Tab` into it shows the calendar and keeps the focus on the field; `↓` moves into the calendar. A Gregorian day field can be typed in (`DD/MM/YYYY`, plus `HH:mm` with `time`); any field accepts a pasted Gregorian date, and a range field a pasted pair of dates.

Hover any navigation arrow, month pill or year pill to see a tooltip naming the target (e.g. *"Next month — ניסן (PgDn)"*).

---

## Global configuration

Set defaults once and every picker inherits them. Per-instance props always win.

```ts
import { setGlobalConfig } from '@simplix-systems/hebrew-date-picker';

setGlobalConfig({
  calendar: 'hebrew',        // default tab everywhere
  highlightHolidays: true,
  highlightShabbat: true,
  showParasha: true,
  showTooltips: true,
  locale: 'he-IL',           // used for Gregorian month names + previews
  labels: {                  // override any text
    today: 'היום',
    confirm: 'בחר',
    rangeStart: 'מתאריך',
    rangeEnd: 'עד תאריך'
  }
});
```

**Nuxt 3** — `plugins/hebrew-datepicker.client.ts`:

```ts
import { setGlobalConfig } from '@simplix-systems/hebrew-date-picker';
export default defineNuxtPlugin(() => {
  setGlobalConfig({ calendar: 'hebrew' });
});
```

`getGlobalConfig()` returns the current snapshot; `resetGlobalConfig()` restores library defaults.

**Can be set globally:** `calendar`, `displayCalendar`, `lang`, `locale`, `labels`, `size`, `primaryColor`, `gregorianMonthFormat`, `hebrewMonthFormat`, `hebrewMonthNumbering`, `monthLeadingZero`, `rounded`, `headerBorder`, `compact`, `outsideDays`, `diaspora`, `highlightShabbat`, `highlightHolidays`, `showParasha`, `showTooltips`, `time`, `seconds`, `timeFormat`, `timeStyle`, `closeOnSelect`, `rangeBehavior`, `singleDayRange`, `emitPartial`, `zIndex`.

Everything else (such as `value`, `mode`, `min` / `max`, `presets`, `theme`) is set on each picker.

### Overridable labels

`gregorianTab`, `hebrewTab`, `today`, `clear`, `confirm`, `rangeStart`, `rangeEnd`, `pickMonth`, `pickYear`, `prevMonth`, `nextMonth`, `prevYear`, `nextYear`, `jumpPrevYear`, `jumpNextYear`, `hebrewPreview`, `gregorianPreview`, `openPicker` (accessible name of the icon button), `popupTitle` (accessible name of the popup), `pickTime` (the button that scrolls a short popup to the time), `hour`, `minute`, `second` (names of the time controls), `presetToday`, `presetYesterday`, `presetLast7Days`, `presetLast30Days`, `presetThisMonth`, `presetLastMonth`, `presetThisYear`, `presetLastYear`, `presetCustom`, `weekdays` (array of 7, Sunday-first).

Global labels belong to the global `lang`; a picker in the other language keeps its own.

---

## Theming

Override any CSS variable on the `.hdp` root, or add the `hdp-dark` class.

```css
.hdp {
  --hdp-primary: #2563eb;
  --hdp-radius: 16px;
  --hdp-shabbat-bg: #fff7ed;
  --hdp-holiday: #b91c1c;
}
```

| Variable | Purpose |
| --- | --- |
| `--hdp-primary` / `--hdp-primary-soft` | Accent + hover/selection tint |
| `--hdp-bg` / `--hdp-text` / `--hdp-muted` | Surface and text colors |
| `--hdp-border` | Borders |
| `--hdp-today` | Today outline |
| `--hdp-shabbat-bg` | Shabbat day background |
| `--hdp-holiday` | Holiday text/marker color |
| `--hdp-radius` / `--hdp-radius-sm` | Corner radii |
| `--hdp-cell-bg` | Background of a regular cell |
| `--hdp-shadow` | Shadow of the picker |
| `--hdp-font` | Font (the page's font by default) |
| `--hdp-on-primary` | Text on the accent color. Worked out from `--hdp-primary`, no need to set it |
| `--hdp-z-index` | `z-index` of the popups (set it on `:root`; 9999 when unset) |
| `--hdp-row-h` | Day-grid row height (≈50px at `md`); the months/years grids follow it so the popup keeps a stable height. |
| `--hdp-head-extra` | Height of the day grid's header. Change it only if you changed that header, so all views keep the same height |

---

## Use cases

- **Hebrew-date forms** — yahrzeits, brit/bar-mitzvah dates, anniversaries by Hebrew date.
- **Shul / community apps** — show the parasha and holidays right in the picker.
- **Booking / reporting ranges** — pick a Hebrew or Gregorian date range with two calendars.
- **Month pickers** — monthly budgets or reports (`precision="month"`).
- **Year pickers** — yearly summaries or Hebrew-year selectors (`precision="year"`).
- **Bilingual products** — let each user default to the calendar they think in via global config.

---

## Using the calendar engine directly

The core exports the calendar primitives, handy for building custom UIs:

```ts
import {
  parseISO, toISO, gregToHebParts, hebToGreg, hebFullString, formatValue,
  getDayEvents, getParasha, isLeapYear
} from '@simplix-systems/hebrew-date-picker';

const day = parseISO('2026-06-16');
gregToHebParts(day);                    // { year: 5786, month: 'Tamuz', day: 1 }
hebFullString(day);                     // "א׳ תמוז תשפ״ו"
getDayEvents(day);                      // [{ name: 'ראש חודש תמוז', type: 'roshchodesh' }]
getParasha(parseISO('2026-06-13'));     // "קרח" (null when it is not a Shabbat)
toISO(hebToGreg(5787, 'Nisan', 15));    // "2027-04-22"
isLeapYear(5787);                       // true
formatValue({ start: '2026-06-01', end: '2026-06-30' }, { calendar: 'gregorian' });
                                        // "01/06/2026 – 30/06/2026"
```

| Function | What it gives |
| --- | --- |
| `parseISO(iso)`, `toISO(date)` | ISO string ↔ local `Date`. |
| `compareISO(a, b)` | Compares two dates, for sorting. |
| `splitDateTime(value)` | `{ date, time }` of a stored value; a value with a timezone becomes local time. |
| `formatValue(value, { calendar, precision, time, seconds, locale })` | The text the field shows for a value or a range. |
| `resultValue(result)` | The plain value of an `onSelect` result, `null` when cleared. |
| `gregToHebParts(date)`, `hebToGreg(year, month, day)` | Gregorian ↔ Hebrew. Months are named `'Tishri'`, `'Heshvan'`, `'Kislev'`, `'Tevet'`, `'Shevat'`, `'Adar'` (`'Adar I'` / `'Adar II'`), `'Nisan'`, `'Iyar'`, `'Sivan'`, `'Tamuz'`, `'Av'`, `'Elul'`. |
| `hebFullString(date)`, `hebMonthName(date)`, `hebMonthYearLabel(date)` | "א׳ תמוז תשפ״ו", "תמוז", "תמוז תשפ״ו". |
| `hebMonthNumber(date, from)` | The number of the Hebrew month, counted from `'tishrei'` (default) or `'nisan'`. |
| `hebDayGematria(day)`, `hebYearGematria(year)`, `hebYearGematriaFull(year)` | "ט״ז", "תשפ״ו", "ה׳תשפ״ו". |
| `parseHebYear(text)` | A year in Hebrew letters → `{ year, full }`: "תשפ״ז" → `{ year: 787, full: false }`, "ה׳תשפ״ז" → `{ year: 5787, full: true }`; `null` without letters. |
| `getMonthsForYear(year)`, `buildYear(year)` | The months of a Hebrew year: `{ num, name, firstGreg, days }`. `buildYear` also says whether it is a leap year. |
| `isLeapYear(year)`, `sameHebMonthInYear(year, month)` | Hebrew leap year; the same month in another year (Adar ↔ Adar II). |
| `getHoliday(date, { diaspora })`, `getRoshChodesh(date)` | `{ name, type }` or `null`. |
| `getParasha(date, { diaspora })` | The weekly portion of a Shabbat, or `null`. |
| `getDayEvents(date, { diaspora })` | Everything on that day, as a list. |
| `gregMonthNames(locale, format, leadingZero)` | The 12 Gregorian months, as names or in another [month format](#month-formats). |
| `resolveLang(lang, element)`, `resolveLocale(lang)`, `langPreset(lang)` | The language `'auto'` gives, and the locale and texts of a language. |
| `DEFAULT_LABELS`, `DEFAULT_LABELS_EN`, `MIN_DATE`, `MIN_ISO` | The built-in texts, and the earliest supported day. |

Also exported: `CalendarView` (a single month calendar, without the button bar) and all the TypeScript types, such as `PickerOptions`, `PickerResult` and `RangePreset`.

---

## A note on accuracy

The Hebrew date is computed with the calendar's fixed arithmetic, so it doesn't depend on the browser. (Some older `Intl` engines are a day off through whole years, such as 5806.) `Intl` is only used for month names. Holiday and Parashat logic defaults to the **Eretz Yisrael** custom (single-day Yom Tov; Shmini Atzeret = Simchat Torah on 22 Tishri). Set `diaspora: true` for the two-day Yom Tov / Diaspora parashot cycle. The package ships with a test suite (`npm test`) that verifies round-trip conversions, leap-year handling, and the joined parashot of 5780–5830 against [hebcal](https://www.hebcal.com/), in both customs.

## License

MIT © Eli
