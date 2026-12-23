<script>
  // Svelte 4/5 wrapper around the framework-agnostic core.
  import { onMount, onDestroy, createEventDispatcher } from 'svelte';
  import { DatePicker, DateInput } from '@simplix-systems/hebrew-date-picker';

  /** @typedef {import('@simplix-systems/hebrew-date-picker').PickerOptions} Options */

  /** @type {string | { start: string, end: string } | null} */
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
  /** @type {Options['presets']} */
  export let presets = undefined;
  /** @type {Options['labels']} */
  export let labels = undefined;

  const dispatch = createEventDispatcher();
  let host;
  let view = null;
  let sig = '';

  // Every option is named here, so Svelte re-runs this when any of them changes.
  $: options = {
    calendar, mode, precision, min, max,
    highlightShabbat, highlightHolidays, showParasha, showTooltips, outsideDays, diaspora,
    displayCalendar, openOnInputClick, iconOnly, allowInput,
    time, seconds, timeFormat, timeStyle,
    lang, locale, rounded, headerBorder, primaryColor, theme, size, compact,
    closeOnSelect, presets, labels
  };

  function onSelect(r) {
    value = 'iso' in r ? r.iso : { start: r.start, end: r.end };
    dispatch('change', { value, result: r });
  }

  function build(opts, asInline, text) {
    const next = JSON.stringify([opts, asInline, text]);
    if (!host || next === sig) return;
    sig = next;
    view?.destroy();
    const all = { ...opts, disabled, value, onSelect };
    view = asInline ? new DatePicker(all).mount(host) : new DateInput({ ...all, placeholder: text }).mount(host);
  }

  onMount(() => build(options, inline, placeholder));
  onDestroy(() => view?.destroy());

  // Rebuild only when an option changes; the value and `disabled` update in
  // place, so typing and an open calendar survive.
  $: build(options, inline, placeholder);
  $: view?.setValue(value ?? null);
  $: view?.setDisabled(disabled);
</script>

<div bind:this={host} class={inline ? 'hdp-host' : 'hdp-input-host'}></div>
