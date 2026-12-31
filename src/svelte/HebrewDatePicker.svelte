<script>
  // Svelte 4/5 wrapper around the framework-agnostic core.
  import { onMount, onDestroy, createEventDispatcher } from 'svelte';
  import { DatePicker, DateInput, resultValue } from '@simplix-systems/hebrew-date-picker';

  /** @typedef {import('@simplix-systems/hebrew-date-picker').DateInputOptions} Options */

  /** @type {import('@simplix-systems/hebrew-date-picker').PickerValue} */
  export let value = null;
  /** @type {Options['calendar']} */
  export let calendar = undefined;
  /** @type {Options['mode']} */
  export let mode = 'single';
  /** @type {Options['precision']} */
  export let precision = 'day';
  /** @type {boolean} */
  export let inline = false;
  /** @type {boolean} */
  export let disabled = false;
  /** @type {boolean} */
  export let readonly = false;
  /** @type {Options['displayCalendar']} */
  export let displayCalendar = undefined;
  /** @type {Options['openOnInputClick']} */
  export let openOnInputClick = undefined;
  /** @type {Options['iconOnly']} */
  export let iconOnly = undefined;
  /** @type {Options['allowInput']} */
  export let allowInput = undefined;
  /** @type {string} */
  export let placeholder = '';
  /** @type {Options['min']} */
  export let min = null;
  /** @type {Options['max']} */
  export let max = null;
  /** @type {Options['disabledDates']} */
  export let disabledDates = undefined;
  /** @type {Options['isDateDisabled']} */
  export let isDateDisabled = undefined;
  /** @type {Options['highlightShabbat']} */
  export let highlightShabbat = undefined;
  /** @type {Options['highlightHolidays']} */
  export let highlightHolidays = undefined;
  /** @type {Options['showParasha']} */
  export let showParasha = undefined;
  /** @type {Options['outsideDays']} */
  export let outsideDays = undefined;
  /** @type {Options['diaspora']} */
  export let diaspora = undefined;
  /** @type {Options['time']} */
  export let time = undefined;
  /** @type {Options['seconds']} */
  export let seconds = undefined;
  /** @type {Options['timeFormat']} */
  export let timeFormat = undefined;
  /** @type {Options['timeStyle']} */
  export let timeStyle = undefined;
  /** @type {Options['lang']} */
  export let lang = undefined;
  /** @type {Options['locale']} */
  export let locale = undefined;
  /** @type {Options['gregorianMonthFormat']} */
  export let gregorianMonthFormat = undefined;
  /** @type {Options['hebrewMonthFormat']} */
  export let hebrewMonthFormat = undefined;
  /** @type {Options['hebrewMonthNumbering']} */
  export let hebrewMonthNumbering = undefined;
  /** @type {Options['monthLeadingZero']} */
  export let monthLeadingZero = undefined;
  /** @type {Options['rounded']} */
  export let rounded = undefined;
  /** @type {Options['headerBorder']} */
  export let headerBorder = undefined;
  /** @type {Options['primaryColor']} */
  export let primaryColor = undefined;
  /** @type {Options['theme']} */
  export let theme = undefined;
  /** @type {Options['size']} */
  export let size = undefined;
  /** @type {Options['compact']} */
  export let compact = undefined;
  /** @type {Options['closeOnSelect']} */
  export let closeOnSelect = undefined;
  /** @type {Options['showTooltips']} */
  export let showTooltips = undefined;
  /** @type {Options['rangeBehavior']} */
  export let rangeBehavior = undefined;
  /** @type {Options['emitPartial']} */
  export let emitPartial = undefined;
  /** @type {Options['closeOnAdjust']} */
  export let closeOnAdjust = undefined;
  /** @type {Options['singleDayRange']} */
  export let singleDayRange = undefined;
  /** @type {Options['appendTo']} */
  export let appendTo = undefined;
  /** @type {Options['zIndex']} */
  export let zIndex = undefined;
  /** @type {Options['name']} */
  export let name = undefined;
  /** @type {Options['id']} */
  export let id = undefined;
  /** @type {Options['autocomplete']} */
  export let autocomplete = undefined;
  /** @type {Options['required']} */
  export let required = undefined;
  /** @type {Options['inputAttrs']} */
  export let inputAttrs = undefined;
  /** @type {Options['presets']} */
  export let presets = undefined;
  /** @type {Options['labels']} */
  export let labels = undefined;

  const dispatch = createEventDispatcher();
  let host;
  let view = null;
  let sig = '';

  // Every option is named here, so Svelte re-runs this when any of them changes.
  // These need a rebuild; `live` changes in place.
  $: options = {
    calendar, mode, precision, min, max,
    highlightShabbat, highlightHolidays, showParasha, showTooltips, outsideDays, diaspora,
    displayCalendar, openOnInputClick, iconOnly, allowInput,
    time, seconds, timeFormat, timeStyle,
    lang, locale, gregorianMonthFormat, hebrewMonthFormat, hebrewMonthNumbering, monthLeadingZero,
    rounded, headerBorder, primaryColor, theme, size, compact,
    closeOnSelect, rangeBehavior, emitPartial, closeOnAdjust, singleDayRange, labels
  };
  $: live = {
    disabled, readonly, presets, disabledDates, isDateDisabled, appendTo, zIndex,
    placeholder, name, id, autocomplete, required, inputAttrs
  };

  function onSelect(r) {
    value = resultValue(r);
    dispatch('change', { value, result: r });
  }

  function build(opts, asInline) {
    const next = JSON.stringify([opts, asInline]);
    if (!host || next === sig) return;
    sig = next;
    view?.destroy();
    const all = {
      ...opts,
      ...live,
      value,
      onSelect,
      onRangeStart: (start) => dispatch('rangeStart', start),
      onClear: () => dispatch('clear'),
      onOpen: () => dispatch('open'),
      onClose: (reason) => dispatch('close', reason)
    };
    view = asInline ? new DatePicker(all).mount(host) : new DateInput(all).mount(host);
  }

  onMount(() => build(options, inline));
  onDestroy(() => view?.destroy());

  // Rebuild only when a plain option changes; the rest updates in place, so typing
  // and an open calendar survive.
  $: build(options, inline);
  $: view?.setValue(value ?? null);
  $: view?.update(live);
</script>

<div bind:this={host} class={inline ? 'hdp-host' : 'hdp-input-host'}></div>
