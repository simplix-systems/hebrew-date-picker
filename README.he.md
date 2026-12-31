<div align="center" dir="rtl">

# @simplix-systems/hebrew-date-picker

<img src="assets/hero.svg" alt="בורר תאריך עברי" width="100%" />

**בורר תאריכים עברי ולועזי — יפה, מלא ביכולות.**

לוח כפול · חגים · פרשת השבוע · בחירת טווח · קיצורי מקלדת · RTL

<p>
  <a href="https://www.npmjs.com/package/@simplix-systems/hebrew-date-picker"><img alt="npm version" src="https://img.shields.io/npm/v/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130&logo=npm"></a>
  <a href="https://www.npmjs.com/package/@simplix-systems/hebrew-date-picker"><img alt="downloads" src="https://img.shields.io/npm/dm/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130"></a>
  <img alt="minzipped size" src="https://img.shields.io/bundlephobia/minzip/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130&label=size">
  <img alt="zero dependencies" src="https://img.shields.io/badge/dependencies-0-4c5fd8?labelColor=1b2130">
  <a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/npm/l/@simplix-systems/hebrew-date-picker?color=4c5fd8&labelColor=1b2130"></a>
</p>

<p>
  <a href="https://simplix-systems.github.io/hebrew-date-picker/"><b>הדגמה חיה</b></a>
  &nbsp;·&nbsp; <a href="https://stackblitz.com/github/simplix-systems/hebrew-date-picker/tree/main/examples/stackblitz-vue"><b>Vue ב-StackBlitz</b></a>
  &nbsp;·&nbsp; <a href="./README.md">English</a>
  &nbsp;·&nbsp; Vue &nbsp;·&nbsp; Nuxt &nbsp;·&nbsp; React &nbsp;·&nbsp; Svelte &nbsp;·&nbsp; Angular &nbsp;·&nbsp; Web Component
</p>

</div>

<div dir="rtl">

---

## יכולות

- **שני לוחות באחד** — מעבר בלחיצה בין תצוגה עברית (`עברי`) ולועזית (`לועזי`).
- **לוח עברי אמיתי** — שנים וימים בגימטריה (`תשפ״ו`, `ט״ו`), שנים מעוברות (`אדר א׳`/`אדר ב׳`), מחושב לפי הכללים הקבועים של הלוח — ולכן אותו תאריך בכל דפדפן, **בלי תלויות** ובלי טבלאות נתונים לתחזק.
- **מצב טווח (range)** — שני חודשים זה לצד זה; בוחרים תאריך התחלה באחד ותאריך סיום בשני, ומקבלים טווח ממוין.
- **מצב חודשים בלבד** — להסתרת רשת הימים כשצריך לבחור רק חודש.
- **מצב שנים בלבד** — הצגת רשת השנים בלבד כשצריך לבחור רק שנה.
- **מועדים יהודיים** (תורניים/הלכתיים בלבד — *לעולם לא* חגי מדינה מודרניים):
  - הדגשת חגים עם טולטיפ (חנוכה, פורים, ט״ו בשבט, פסח, שבועות, סוכות, צומות…).
  - **פרשת השבוע** בכל שבת, כולל פרשיות מחוברות (כגון *ויקהל-פקודי*) וטיפול בשבתות שחלות בחג.
  - ראש חודש ודחיית צומות.
- **הדגשת שבתות**.
- **קיצורי מקלדת** עם טולטיפ על כל פקד.
- **קובץ הגדרות גלובלי** — מגדירים ברירות מחדל פעם אחת.
- **ניתן לעיצוב** דרך משתני CSS; כולל ערכת נושא כהה.
- טיפוסי **TypeScript** מלאים.

## התקנה

```bash
npm install @simplix-systems/hebrew-date-picker
```

ייבוא גיליון הסגנון פעם אחת, בכל מקום באפליקציה:

```js
import '@simplix-systems/hebrew-date-picker/style.css';
```

---

## התחלה מהירה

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

> **ב-Nuxt:** הרכיב רץ בצד-לקוח בלבד. עוטפים ב-`<ClientOnly>` או רושמים אותו
> בפלאגין `~/plugins/hebrew-datepicker.client.ts` (ראו [הגדרות גלובליות](#הגדרות-גלובליות)).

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

### Angular (רכיב standalone)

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

מוסיפים `import '@simplix-systems/hebrew-date-picker/style.css';` לסגנונות הגלובליים, או ל-`angular.json` → `styles`.

### Web Component (ללא פריימוורק)

```html
<link rel="stylesheet" href="node_modules/@simplix-systems/hebrew-date-picker/dist/hebrew-datepicker.css" />
<script type="module">
  import '@simplix-systems/hebrew-date-picker/webcomponent'; // רושם את <hebrew-date-picker>
</script>

<hebrew-date-picker calendar="hebrew" show-parasha highlight-holidays></hebrew-date-picker>
<script>
  document.querySelector('hebrew-date-picker')
    .addEventListener('change', (e) => console.log(e.detail)); // { iso, type } או { start, end, type }
</script>
```

כל אפשרות מהטבלה למטה היא מאפיין ב-kebab-case ‏(`show-parasha`, ‏`time-format`, ‏`display-calendar`, ‏`primary-color`…). מאפיין בוליאני פעיל כשהוא קיים, וכבוי עם `="false"`. הרכיב מציג את הלוח במקום; `inline="false"` — או `icon-only` / ‏`allow-input` — מציג שדה קלט.

טווח נכתב כ-JSON, ‏`value='{"start":"2026-06-01","end":"2026-06-30"}'`, או דרך המאפיין `.value` ב-JS. אפשרויות שאינן טקסט הן מאפייני JS: ‏`.labels`, ‏`.presets`, ‏`.disabledDates`, ‏`.isDateDisabled`, ‏`.inputAttrs`, ‏`.appendTo`. (גם `disabled-dates="2026-12-25, 2026-12-26"` עובד.) הדגמה מלאה ב-`examples/demo.html`.

**אין כלי build?** השתמשו בבנייה הגלובלית עם `<script>` רגיל (עובד גם מ-`file://`):

```html
<link rel="stylesheet" href="@simplix-systems/hebrew-date-picker/dist/hebrew-datepicker.css" />
<script src="@simplix-systems/hebrew-date-picker/dist/hebrew-datepicker.global.js"></script>
<hebrew-date-picker calendar="hebrew"></hebrew-date-picker>
<!-- window.HebrewDatePicker חושף גם DatePicker, setGlobalConfig וכו' -->
```

### JavaScript טהור (הליבה, ללא פריימוורק)

```js
import { DatePicker } from '@simplix-systems/hebrew-date-picker';
import '@simplix-systems/hebrew-date-picker/style.css';

// מוטמע (inline):
new DatePicker({ calendar: 'hebrew', showParasha: true,
  onSelect: (r) => console.log(r) }).mount(document.getElementById('cal'));

// או כחלונית קופצת מעוגנת לאינפוט:
const input = document.querySelector('#date-input');
input.addEventListener('click', () => {
  new DatePicker({ value: input.value, onSelect: (r) => (input.value = r.iso) }).open(input);
});
```

שדה מוכן, כמו בעוטפים:

```js
import { DateInput } from '@simplix-systems/hebrew-date-picker';

// השדה המלא (סמל, ניקוי, הקלדה):
new DateInput({ name: 'date', onSelect: (r) => console.log(r) })
  .mount(document.getElementById('field'));

// או חיבור לשדה שכבר קיים בדף:
new DateInput({ value: '2026-06-16' }).attach({
  anchor: document.querySelector('.box'),        // החלונית מתיישרת לפיו
  input: document.querySelector('.box input'),
  trigger: document.querySelector('.box .icon'), // פותח וסוגר
  clear: document.querySelector('.box .clear')   // מקבל is-shown כשיש ערך
});
```

---

## אפשרויות / דגלים

כל אפשרות עובדת גם כ-prop (Vue/React/Svelte/Angular) וגם כאופציה ל-`DatePicker`.

| אפשרות | טיפוס | ברירת מחדל | תיאור |
| --- | --- | --- | --- |
| `calendar` | `'gregorian' \| 'hebrew'` | `'hebrew'` | הלוח הראשי/ברירת המחדל. |
| `mode` | `'single' \| 'range'` | `'single'` | תאריך בודד או טווח התחלה–סיום (שני לוחות). |
| `precision` | `'day' \| 'month' \| 'year'` | `'day'` | `'month'` מציג רק את רשת החודשים (בחירת חודשים בלבד); `'year'` מציג רק את רשת השנים (בחירת שנים בלבד). |
| `inline` | `boolean` | `false` (ב-Web Component: ‏`true`) | הלוח מוצג במקום, או שדה שפותח אותו כחלונית קופצת. |
| `disabled` | `boolean` | `false` | הצגת הערך בלי אפשרות לשנות אותו. אפשר להחליף בכל רגע. |
| `readonly` | `boolean` | `false` | כמו `disabled`, אבל אפשר להיכנס לשדה ולהעתיק ממנו, ואפשר לדפדף בלוח שמוצג במקום. |
| `value` | `string \| Date \| { start, end } \| null` | `null` | הערך. ISO `"YYYY-MM-DD"`, אפשר עם שעה (`T` או רווח); ערך עם `Z` / ‏`+03:00` ואובייקט `Date` מוצגים בשעון המקומי. אובייקט במצב טווח. מה שחוזר הוא תמיד מחרוזות ISO, או `null` כשהשדה ריק. |
| `min` / `max` | `string \| null` | `null` | התאריך המוקדם/המאוחר ביותר לבחירה (ISO) — בלחיצה, במקלדת, בהקלדה, בהדבקה, ב"היום" ובטווחים המהירים. |
| `disabledDates` | `Array<string \| { start, end }>` | — | ימים, או רצפים של ימים, שאי אפשר לבחור. |
| `isDateDisabled` | `(iso) => boolean` | — | אותו דבר בתור כלל, ראו [חסימת ימים](#חסימת-ימים). |
| `highlightShabbat` | `boolean` | `true` | הדגשת שבתות. |
| `highlightHolidays` | `boolean` | `true` | סימון חגים תורניים + טולטיפ. |
| `showParasha` | `boolean` | `true` | הצגת פרשת השבוע בשבת. |
| `outsideDays` | `boolean` | `true` | הצגת ימי החודש הקודם/הבא בתוך הלוח (באפור, ניתנים לבחירה). |
| `lang` | `'he' \| 'en' \| 'auto'` | `'he'` | שפת הממשק: תוויות, שמות חודשים וכיוון; `labels` עדיין גובר. ‏`'auto'` הולך לפי הדף — מאפיין `lang` הקרוב, אחר כך `<html lang>`, ואם אין אז עברית — ומתעדכן כשהוא משתנה. |
| `locale` | `string` | לפי `lang` | ה-locale של שמות החודשים והתצוגה המקדימה (`'he-IL'`, `'en-US'`, `'fr'`…). |
| `seconds` | `boolean` | `false` | בחירת שניות גם (`"YYYY-MM-DDTHH:mm:ss"`). דורש `time`. |
| `gregorianMonthFormat` | `'name' \| 'number' \| 'number-name'` | `'name'` | איך נכתבים החודשים הלועזיים בלוח, ראו [תצוגת חודשים](#תצוגת-חודשים). |
| `hebrewMonthFormat` | `'name' \| 'number' \| 'number-name'` | `'name'` | אותו דבר לחודשים העבריים, בנפרד. |
| `hebrewMonthNumbering` | `'tishrei' \| 'nisan'` | `'tishrei'` | איזה חודש עברי הוא מספר 1. |
| `monthLeadingZero` | `boolean` | `true` | אפס מוביל במספרי חודש קטנים מ-10: `true` נותן 02 / 02 פבר, `false` נותן 2 / 2 פבר. לשני הלוחות. |
| `rounded` | `boolean` | `false` | תאי ימים עגולים במקום מרובעים. |
| `headerBorder` | `boolean` | `true` | מסגרת סביב חיצי הניווט וה-pills של הכותרת. `false` = כותרת ללא מסגרת (שום דבר אחר לא משתנה). |
| `showTooltips` | `boolean` | `true` | טולטיפ של קיצורי מקלדת על הפקדים. |
| `diaspora` | `boolean` | `false` | מנהג חו״ל: 2 ימים טובים + פרשיות לפי חו״ל. |
| `displayCalendar` | `'hebrew' \| 'gregorian'` | `'hebrew'` | הלוח שיוצג ב-input לאחר הבחירה (מצב popup/input). |
| `time` | `boolean` | `false` | הוספת בורר שעה. הערך שמתקבל הופך ל-`"YYYY-MM-DDTHH:mm"` (לכל קצה בטווח). |
| `timeFormat` | `'12' \| '24'` | `'24'` | שעון 12 או 24 שעות. |
| `timeStyle` | `'native' \| 'dropdown' \| 'stepper' \| 'clock'` | `'dropdown'` | `native` = בורר השעה של המכשיר; `dropdown` = תפריטים; `stepper` = חצים ▲▼; `clock` = שעון אנלוגי. (`normal`→dropdown, `mobile`→clock עדיין נתמכים.) |
| `primaryColor` | `string` | — | צבע ההדגשה לכפתור האישור וליום הנבחר (כל צבע CSS). |
| `theme` | `'light' \| 'dark' \| 'auto'` | `'light'` | ערכת צבע. `'auto'` עוקב אחרי העדפת מערכת ההפעלה/הדפדפן. |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | גודל כללי של הבורר. |
| `compact` | `boolean` | `false` | תצוגה מינימלית: מסתיר תאריך משני, כותרת משנה ותצוגה מקדימה. |
| `closeOnSelect` | `boolean` | `true` | סגירת החלונית הקופצת בעת בחירת יום (מתעלם כש-`time` פעיל — אישור דרך הכפתור). |
| `rangeBehavior` | `'adjust' \| 'restart'` | `'adjust'` | מצב טווח: מה עושה לחיצה כשהטווח כבר מלא. ‏`'adjust'` מזיז את ההתחלה (בלוח ההתחלה) או את הסוף (בלוח הסוף). ‏`'restart'` מתחיל טווח חדש, והלחיצה הבאה משלימה אותו. |
| `singleDayRange` | `boolean` | `false` | מצב טווח: סגירה אחרי לחיצה אחת לוקחת את אותו יום כהתחלה וכסוף. בלי זה טווח שלא הושלם נזרק. ‏`Esc` תמיד זורק אותו. |
| `closeOnAdjust` | `boolean` | כמו `closeOnSelect` | מצב טווח עם `rangeBehavior: 'adjust'`: לסגור את החלונית אחרי לחיצה שהזיזה קצה אחד של טווח מלא. ‏`false` משאיר אותה פתוחה, כך שאפשר להזיז את שני הקצוות לפני אישור. |
| `emitPartial` | `boolean` | `false` | מצב טווח: לדווח גם על טווח שיש בו רק יום אחד, ‏`{ start, end: '' }`. |
| `presets` | `boolean \| RangePreset[]` | `false` | מצב טווח: סרגל טווחים מהירים (היום, אתמול, 7/30 הימים האחרונים, החודש/השנה הזו והקודמים + מותאם אישית). "החודש הזה" וכן "החודש/השנה שעברה" הם טווחים מלאים (עברי או לועזי, לפי הלשונית הפעילה — בעברית: א׳ תשרי → כ״ט אלול); "השנה הזו" היא חלון מתגלגל — מאותו יום לפני שנה ועד היום. אפשר להעביר מערך `{ label, range }` להתאמה מלאה. |
| `iconOnly` | `boolean` | `false` | מצב input: הצגת כפתור סמל-לוח בלבד במקום שדה טקסט (טריגר בלבד, ללא ערך גלוי/מוקלד). |
| `allowInput` | `boolean` | `true` | מצב input: אפשרות הקלדת תאריך חופשי בשדה (חל רק על יום בלוח לועזי, בחירה בודדת). כשמופעל — לחיצה על השדה פותחת את הלוח עם סמן מוכן להקלדה ומשאירה את השדה גלוי; `false` = פתיחה בלחיצה בלבד. |
| `openOnInputClick` | `boolean` | `true` | מצב input בתצוגה לועזית: `false` = רק סמל הלוח פותח את החלונית. |
| `name`, `id`, `autocomplete`, `required`, `placeholder` | | ‏`autocomplete`: ‏`'off'` | מצב input: מאפיינים של השדה עצמו, כך ש-`<label for>` עובד. טופס שולח את הטקסט שמוצג, לא את ערך ה-ISO. ב-Angular וב-Web Component המזהה נקרא `inputId` / ‏`input-id`. |
| `inputAttrs` | `object` | — | מצב input: כל מאפיין אחר של השדה, למשל `{ 'aria-describedby': 'hint' }`. ב-Vue וב-React מאפייני `aria-*` עוברים לשדה לבד. |
| `appendTo` | `HTMLElement \| string` | הדף, או חלון הדו-שיח שסביב השדה | חלונית: לאן להוסיף אותה (אלמנט או סלקטור). |
| `zIndex` | `number` | `9999` | חלונית: ה-`z-index` שלה. לכולן בבת אחת: ‏`setGlobalConfig({ zIndex })`, או `--hdp-z-index` על `:root`. |
| `labels` | `Partial<PickerLabels>` | — | דריסת כל טקסט גלוי (ראו למטה). |

**אירועים / קישור ערך**

| | ערך | התחיל טווח | נוקה | נפתח | נסגר |
| --- | --- | --- | --- | --- | --- |
| Vue | `v-model`, ‏`@change` (התוצאה) | `@range-start` | `@clear` | `@open` | `@close` |
| React | `onChange(value, result)` | `onRangeStart` | `onClear` | `onOpen` | `onClose` |
| Svelte | `bind:value`, ‏`on:change` | `on:rangeStart` | `on:clear` | `on:open` | `on:close` |
| Angular | `[(value)]` או `formControlName`, ‏`(change)` | `(rangeStart)` | `(clear)` | `(open)` | `(close)` |
| Web Component | `.value`, ‏`change` | `range-start` | `clear` | `open` | `close` |
| ליבה | `onSelect(result)` | `onRangeStart` | `onClear` | `onOpen` | `onClose` |

- הערך הוא מחרוזת ISO, ‏`{ start, end }` במצב טווח, או `null` כשניקו אותו.
- ה-**result** הוא `{ iso, type }`, או `{ start, end, type }` לטווח (מחרוזות ריקות אחרי ניקוי), כש-`type` הוא הלוח שהיה פעיל.
- טווח מדווח פעם אחת, כששני הימים נבחרו. "התחיל טווח" נותן את היום הראשון.
- "נסגר" נותן את הסיבה: ‏`'select'`, ‏`'escape'`, ‏`'tab'`, ‏`'outside'` או `'api'`.

**המתודות של מחלקות הליבה**

| מתודה | `DatePicker` | `DateInput` | |
| --- | --- | --- | --- |
| `mount(element)` | כן | כן | הצבת הלוח / השדה בדף. |
| `attach({ anchor, input, … })` | | כן | הפעלת שדה שכבר קיים בדף. |
| `open()` | `open(anchor)` | כן | פתיחת החלונית, ליד `anchor`. |
| `close()` | כן | כן | סגירה. |
| `opened` (מאפיין) | כן | | האם החלונית פתוחה. |
| `getValue()` | התוצאה, ‏`{ iso, type }` | ערך ה-ISO, או `null` | הערך הנוכחי. |
| `setValue(value)` | כן | כן | שינוי הערך, בלי אירוע. |
| `setDisabled(on)`, `setReadonly(on)` | כן | כן | החלפת המצבים האלה. |
| `update({ … })` | כן | כן | שינוי `presets`, ‏`disabledDates`, ‏`isDateDisabled`, ‏`appendTo`, ‏`zIndex` ומאפייני השדה בלי לסגור חלונית פתוחה. |
| `setLang(lang)`, `setTheme(theme)` | כן | | החלפת השפה / ערכת הצבע. |
| `focus()`, `pressKey(key, shift)` | כן | | העברת הפוקוס ללוח; ביצוע מקש בתוכו. |
| `refreshContrast()` | כן | | חישוב מחדש של צבע הטקסט, אחרי שה-CSS שלך שינה את `--hdp-primary`. |
| `destroy()` | כן | כן | הסרה, יחד עם המאזינים. |

העוטפים קוראים להן לבד כש-prop משתנה.

ל-`DatePicker` יש עוד שתי אפשרויות, לחלונית שנפתחת משדה שלך. ‏`DateInput` והעוטפים קובעים אותן לבד:

- `autoFocus` (ברירת מחדל `true`): הפוקוס עובר ללוח בפתיחה. ‏`false` משאיר את הסמן בשדה.
- `keepAnchorVisible` (ברירת מחדל `false`): להעדיף פתיחה מתחת לשדה, כך שהוא נשאר גלוי בזמן הקלדה.

החלונית נפתחת תמיד בתוך החלון. כשאין מספיק מקום היא מתקצרת ונגללת מבפנים — נפתחת על רשת הימים, והלשוניות והלחצנים נשארים בהישג יד — וכדי להציג את כל הרשת היא עשויה לכסות את השדה. בחירה שסוגרת את החלונית משאירה אותה לרגע על המסך, דוהה, כשהבחירה מסומנת (לא עם `prefers-reduced-motion`).

### חסימת ימים

```js
import { parseISO, getHoliday } from '@simplix-systems/hebrew-date-picker';

// בלי שבתות ובלי ימים טובים
const isDateDisabled = (iso) => {
  const day = parseISO(iso);
  return day.getDay() === 6 || getHoliday(day)?.type === 'yomtov';
};
```

יום חסום אי אפשר לבחור בלחיצה, בהקלדה, בהדבקה או במקלדת. טווח יכול לעבור מעליו, אבל לא להתחיל או להסתיים בו; טווח מהיר מתקצר לחלק הפנוי שלו. ברזולוציית חודש / שנה הכלל נשאל על היום הראשון של החודש / השנה.

### תצוגת חודשים

```html
<HebrewDatePicker v-model="date" gregorian-month-format="number-name" hebrew-month-format="number" />
```

| ערך | `gregorianMonthFormat` | `hebrewMonthFormat` |
| --- | --- | --- |
| `'name'` (ברירת מחדל) | פברואר | אייר |
| `'number'` | 02 | 08 |
| `'number-name'` | 02 פבר | 08 אייר |

- כל אפשרות חלה על החודשים שלה בכל מקום שהלוח מציג אותם: הכותרת, רשת החודשים, השורה שמתחת לכותרת, והתצוגה המקדימה בבורר חודשים. הטקסט שבשדה והערך לא משתנים.
- ליד מספר, השם הלועזי מקוצר: שלוש האותיות הראשונות בעברית, והשם המקוצר של השפה בשפות אחרות. שמות החודשים העבריים נשארים מלאים.
- `monthLeadingZero: false` (`:month-leading-zero="false"`) מוריד את האפס: 2, ‏2 פבר, ‏2/2026.
- החודשים העבריים נספרים מתשרי, לפי הסדר ברשת. אחרי אדר המספר גדול באחד בשנה מעוברת: ניסן הוא 07, או 08. עם `hebrewMonthNumbering: 'nisan'` ניסן הוא תמיד 01, תשרי 07, אדר (וגם אדר א׳) 12 ואדר ב׳ 13.
- חודש שמוצג במספר שומר על השם המלא לקוראי מסך, וגם כטולטיפ ברשת החודשים.

### דוגמה — חודשים בלבד

```html
<HebrewDatePicker v-model="month" precision="month" calendar="hebrew" />
```

### דוגמה — שנים בלבד

```html
<HebrewDatePicker v-model="year" precision="year" calendar="hebrew" />
```

`precision="year"` נפתח ישר לרשת השנים ומבצע בחירה מיד עם לחיצה על שנה (ה-`iso`
הוא היום הראשון של אותה שנה — 1 בינואר לגרגוריאני, א׳ בתשרי לעברי).

### דוגמה — טווח

```html
<HebrewDatePicker v-model="range" mode="range" />
<!-- range === { start: "2026-06-01", end: "2026-06-30" }, או null אחרי ניקוי -->
```

---

## קיצורי מקלדת

| מקש | רשת ימים | רשת חודשים | רשת שנים |
| --- | --- | --- | --- |
| `← / →` | ‎± יום | ‎± חודש | ‎± שנה |
| `↑ / ↓` | ‎± שבוע | ‎± שורה | ‎± שורה |
| `PageUp` / `PageDown` | ‎± חודש (עם `Shift`: ‎± שנה) | ‎± שנה | ‎± בלוק 20 שנה |
| `Home` / `End` | תחילת/סוף החודש | ינואר/דצמבר (תשרי/אלול) | קצות הבלוק |
| `Enter` | בחירת היום המסומן | בחירת החודש | בחירת השנה |
| `Esc` | סגירת החלונית | | |
| `Tab` | לפקד הבא; אחרי האחרון החלונית נסגרת והפוקוס עובר לשדה הבא | | |

> החצים הולכים לפי מה שרואים: בעברית (**RTL**) ‏`→` הוא היום ה*קודם* ו-`←` היום ה*הבא*; באנגלית (LTR) להפך.

**רשת שנים:** הקלדת שנה עוברת אליה — ארבע ספרות (`2027`; בלוח העברי `5787`) או אותיות (`תשפז`, באלף שמוצג; `התשפז` כולל גם את האלף). `Backspace` מוחק תו. גלגלת העכבר מדפדפת בבלוקים של 20 שנה.

**שעון אנלוגי (`timeStyle: 'clock'`):** לחיצה או גרירה על הלוח בוחרות ערך מדויק. כשהפוקוס על הלוח, `↑ / →` ו-`↓ / ←` משנים ב-1, ‏`PageUp` / `PageDown` ב-5 דקות (6 שעות), `Home` / `End` עוברים לערך הראשון / האחרון, ו-`Enter` עובר מהשעות לדקות. בפקד ‎−/+‎ שמתחת ללוח אפשר גם להקליד מספר.

בשדה: כניסה עם `Tab` מציגה את הלוח ומשאירה את הפוקוס בשדה; `↓` נכנס ללוח. בשדה של יום לועזי אפשר להקליד (`DD/MM/YYYY`, ועם `time` גם `HH:mm`); בכל שדה אפשר להדביק תאריך לועזי, ובשדה טווח — זוג תאריכים.

מעבר עכבר מעל חץ ניווט, גלולת חודש או גלולת שנה מציג טולטיפ עם היעד (למשל *"חודש הבא — ניסן (PgDn)"*).

---

## הגדרות גלובליות

מגדירים ברירות מחדל פעם אחת וכל בורר יורש אותן. props ברמת המופע תמיד גוברים.

```ts
import { setGlobalConfig } from '@simplix-systems/hebrew-date-picker';

setGlobalConfig({
  calendar: 'hebrew',        // לשונית ברירת מחדל בכל מקום
  highlightHolidays: true,
  highlightShabbat: true,
  showParasha: true,
  showTooltips: true,
  locale: 'he-IL',           // לשמות חודשים לועזיים ולתצוגה המקדימה
  labels: {                  // דריסת טקסטים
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

‏`getGlobalConfig()` מחזיר את ההגדרות הנוכחיות; ‏`resetGlobalConfig()` מאפס לברירות המחדל.

**אפשר לקבוע גלובלית:** `calendar`, ‏`displayCalendar`, ‏`lang`, ‏`locale`, ‏`labels`, ‏`size`, ‏`primaryColor`, ‏`gregorianMonthFormat`, ‏`hebrewMonthFormat`, ‏`hebrewMonthNumbering`, ‏`monthLeadingZero`, ‏`rounded`, ‏`headerBorder`, ‏`compact`, ‏`outsideDays`, ‏`diaspora`, ‏`highlightShabbat`, ‏`highlightHolidays`, ‏`showParasha`, ‏`showTooltips`, ‏`time`, ‏`seconds`, ‏`timeFormat`, ‏`timeStyle`, ‏`closeOnSelect`, ‏`rangeBehavior`, ‏`singleDayRange`, ‏`emitPartial`, ‏`zIndex`.

כל השאר (כמו `value`, ‏`mode`, ‏`min` / `max`, ‏`presets`, ‏`theme`) נקבע בכל בורר בנפרד.

### טקסטים שניתן לדרוס

‏`gregorianTab`, `hebrewTab`, `today`, `clear`, `confirm`, `rangeStart`, `rangeEnd`, `pickMonth`, `pickYear`, `prevMonth`, `nextMonth`, `prevYear`, `nextYear`, `jumpPrevYear`, `jumpNextYear`, `hebrewPreview`, `gregorianPreview`, `openPicker` (השם הנגיש של כפתור הסמל), `popupTitle` (השם הנגיש של החלונית), `pickTime` (הכפתור שגולל חלונית קצרה אל השעה), `hour`, `minute`, `second` (שמות פקדי השעה), `presetToday`, `presetYesterday`, `presetLast7Days`, `presetLast30Days`, `presetThisMonth`, `presetLastMonth`, `presetThisYear`, `presetLastYear`, `presetCustom`, `weekdays` (מערך של 7, ראשון תחילה).

תוויות גלובליות שייכות ל-`lang` הגלובלי; בורר בשפה האחרת נשאר עם התוויות שלו.

---

## עיצוב (Theming)

דורסים כל משתנה CSS על שורש `.hdp`, או מוסיפים את המחלקה `hdp-dark`.

```css
.hdp {
  --hdp-primary: #2563eb;
  --hdp-radius: 16px;
  --hdp-shabbat-bg: #fff7ed;
  --hdp-holiday: #b91c1c;
}
```

| משתנה | תפקיד |
| --- | --- |
| `--hdp-primary` / `--hdp-primary-soft` | צבע הדגשה + ריחוף/בחירה |
| `--hdp-bg` / `--hdp-text` / `--hdp-muted` | צבעי משטח וטקסט |
| `--hdp-border` | מסגרות |
| `--hdp-today` | מסגרת "היום" |
| `--hdp-shabbat-bg` | רקע יום שבת |
| `--hdp-holiday` | צבע טקסט/סימון חג |
| `--hdp-radius` / `--hdp-radius-sm` | עיגול פינות |
| `--hdp-cell-bg` | רקע של תא רגיל |
| `--hdp-shadow` | הצל של הבורר |
| `--hdp-font` | הגופן (ברירת המחדל: הגופן של הדף) |
| `--hdp-on-primary` | צבע הטקסט על צבע ההדגשה. מחושב לבד לפי `--hdp-primary`, אין צורך להגדיר |
| `--hdp-z-index` | ה-`z-index` של החלוניות (מגדירים על `:root`; ‏9999 אם לא הוגדר) |
| `--hdp-row-h` | גובה שורה בלוח הימים (כ-50px ב-`md`); רשת החודשים/השנים נגזרת ממנו כדי שגובה החלון יישאר יציב. |
| `--hdp-head-extra` | גובה הכותרת של רשת הימים. משנים רק אם שינית את גובה הכותרת, כדי שהגובה יישאר אחיד בין התצוגות |

---

## שימושים (Use cases)

- **טפסים בתאריך עברי** — יארצייטים, ברית/בר-מצווה, ימי שנה לפי תאריך עברי.
- **אפליקציות קהילה/בית כנסת** — להציג פרשה וחגים ישירות בבורר.
- **טווחי הזמנות/דוחות** — בחירת טווח תאריכים עברי או לועזי בשני לוחות.
- **בוררי חודשים** — תקציבים או דוחות חודשיים (`precision="month"`).
- **בוררי שנים** — סיכומים שנתיים או בוררי שנה עברית (`precision="year"`).
- **מוצרים דו-לשוניים** — לתת לכל משתמש ברירת מחדל ללוח שבו הוא חושב, דרך ההגדרות הגלובליות.

---

## שימוש ישיר במנוע הלוח

הליבה מייצאת את פונקציות הלוח, נוח לבניית ממשקים מותאמים:

```ts
import {
  parseISO, toISO, gregToHebParts, hebToGreg, hebFullString, formatValue,
  getDayEvents, getParasha, isLeapYear
} from '@simplix-systems/hebrew-date-picker';

const day = parseISO('2026-06-16');
gregToHebParts(day);                    // { year: 5786, month: 'Tamuz', day: 1 }
hebFullString(day);                     // "א׳ תמוז תשפ״ו"
getDayEvents(day);                      // [{ name: 'ראש חודש תמוז', type: 'roshchodesh' }]
getParasha(parseISO('2026-06-13'));     // "קרח" (null כשזו לא שבת)
toISO(hebToGreg(5787, 'Nisan', 15));    // "2027-04-22"
isLeapYear(5787);                       // true
formatValue({ start: '2026-06-01', end: '2026-06-30' }, { calendar: 'gregorian' });
                                        // "01/06/2026 – 30/06/2026"
```

| פונקציה | מה היא נותנת |
| --- | --- |
| `parseISO(iso)`, `toISO(date)` | מחרוזת ISO ↔ `Date` מקומי. |
| `compareISO(a, b)` | השוואת שני תאריכים, למיון. |
| `splitDateTime(value)` | `{ date, time }` של ערך שמור; ערך עם אזור זמן הופך לשעון המקומי. |
| `formatValue(value, { calendar, precision, time, seconds, locale })` | הטקסט שהשדה מציג לערך או לטווח. |
| `resultValue(result)` | הערך עצמו מתוך תוצאה של `onSelect`, ‏`null` אחרי ניקוי. |
| `gregToHebParts(date)`, `hebToGreg(year, month, day)` | לועזי ↔ עברי. שמות החודשים: `'Tishri'`, `'Heshvan'`, `'Kislev'`, `'Tevet'`, `'Shevat'`, `'Adar'` (`'Adar I'` / `'Adar II'`), `'Nisan'`, `'Iyar'`, `'Sivan'`, `'Tamuz'`, `'Av'`, `'Elul'`. |
| `hebFullString(date)`, `hebMonthName(date)`, `hebMonthYearLabel(date)` | "א׳ תמוז תשפ״ו", "תמוז", "תמוז תשפ״ו". |
| `hebMonthNumber(date, from)` | מספר החודש העברי, מ-`'tishrei'` (ברירת מחדל) או מ-`'nisan'`. |
| `hebDayGematria(day)`, `hebYearGematria(year)`, `hebYearGematriaFull(year)` | "ט״ז", "תשפ״ו", "ה׳תשפ״ו". |
| `parseHebYear(text)` | שנה באותיות ← `{ year, full }`: ‏"תשפ״ז" ← `{ year: 787, full: false }`, ‏"ה׳תשפ״ז" ← `{ year: 5787, full: true }`; ‏`null` כשאין אותיות. |
| `getMonthsForYear(year)`, `buildYear(year)` | חודשי שנה עברית: `{ num, name, firstGreg, days }`. ‏`buildYear` אומר גם אם השנה מעוברת. |
| `isLeapYear(year)`, `sameHebMonthInYear(year, month)` | שנה מעוברת; אותו חודש בשנה אחרת (אדר ↔ אדר ב׳). |
| `getHoliday(date, { diaspora })`, `getRoshChodesh(date)` | `{ name, type }` או `null`. |
| `getParasha(date, { diaspora })` | פרשת השבוע של שבת, או `null`. |
| `getDayEvents(date, { diaspora })` | כל מה שיש באותו יום, כרשימה. |
| `gregMonthNames(locale, format, leadingZero)` | 12 החודשים הלועזיים, בשמות או ב[תצוגה אחרת](#תצוגת-חודשים). |
| `resolveLang(lang, element)`, `resolveLocale(lang)`, `langPreset(lang)` | השפה ש-`'auto'` נותן, וה-locale והטקסטים של שפה. |
| `DEFAULT_LABELS`, `DEFAULT_LABELS_EN`, `MIN_DATE`, `MIN_ISO` | הטקסטים המובנים, והיום המוקדם ביותר שנתמך. |

החבילה מייצאת גם את `CalendarView` (לוח של חודש אחד, בלי סרגל הכפתורים) ואת כל הטיפוסים של TypeScript, כמו `PickerOptions`, ‏`PickerResult` ו-`RangePreset`.

---

## הערה על דיוק

התאריך העברי מחושב לפי הכללים הקבועים של הלוח, ולכן אינו תלוי בדפדפן. (בחלק ממנועי ה-`Intl` הישנים יש טעות של יום לאורך שנים שלמות, למשל ה׳תת״ו.) ‏`Intl` משמש רק לשמות החודשים. לוגיקת החגים והפרשות נוהגת כברירת מחדל כמנהג **ארץ ישראל** (יום-טוב אחד; שמיני עצרת = שמחת תורה בכ״ב תשרי). עם `diaspora: true` מתקבל מחזור חו״ל (2 ימים טובים ופרשיות חו״ל). החבילה כוללת בדיקות (`npm test`) המאמתות המרות הלוך-ושוב, שנים מעוברות, ואת הפרשות המחוברות בשנים ה׳תש״פ–ה׳תק״ץ מול [hebcal](https://www.hebcal.com/), בשני המנהגים.

## רישיון

MIT © Eli

</div>
