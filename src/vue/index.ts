// Vue 3 wrapper (works in Nuxt 3 — import client-side or via a plugin).
import { defineComponent, h, ref, onMounted, onBeforeUnmount, onUpdated, watch, type PropType } from 'vue';
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { ariaAttrs, pickLive, pickOptions, resultValue, type WrapperValue } from '../shared/bind';
import type {
  CalendarType,
  SelectionMode,
  Precision,
  LangOption,
  Theme,
  TimeFormat,
  TimeStyle,
  PickerSize,
  MonthFormat,
  HebrewMonthNumbering,
  PickerResult,
  PickerLabels,
  PickerOptions,
  PickerValue,
  RangeBehavior,
  RangePreset,
  FieldOptions,
  CloseReason,
  ISODate
} from '../core/types';

// `default: undefined` keeps an absent boolean prop unset (Vue would make it
// `false`), so the global config still applies.
const optionalBoolean = { type: Boolean, default: undefined };

export const HebrewDatePicker = defineComponent({
  name: 'HebrewDatePicker',
  inheritAttrs: false, // aria-* goes to the field; see render
  props: {
    modelValue: { type: [String, Object, Date] as PropType<PickerValue>, default: null },
    calendar: { type: String as PropType<CalendarType>, default: undefined },
    mode: { type: String as PropType<SelectionMode>, default: 'single' },
    precision: { type: String as PropType<Precision>, default: 'day' },
    inline: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    min: { type: String as PropType<ISODate>, default: null },
    max: { type: String as PropType<ISODate>, default: null },
    disabledDates: { type: Array as PropType<PickerOptions['disabledDates']>, default: undefined },
    isDateDisabled: { type: Function as PropType<PickerOptions['isDateDisabled']>, default: undefined },
    highlightShabbat: optionalBoolean,
    highlightHolidays: optionalBoolean,
    showParasha: optionalBoolean,
    showTooltips: optionalBoolean,
    outsideDays: optionalBoolean,
    diaspora: optionalBoolean,
    displayCalendar: { type: String as PropType<CalendarType>, default: undefined },
    time: optionalBoolean,
    seconds: optionalBoolean,
    openOnInputClick: optionalBoolean,
    iconOnly: optionalBoolean,
    allowInput: optionalBoolean,
    timeFormat: { type: String as PropType<TimeFormat>, default: undefined },
    timeStyle: { type: String as PropType<TimeStyle>, default: undefined },
    lang: { type: String as PropType<LangOption>, default: undefined },
    locale: { type: String, default: undefined },
    gregorianMonthFormat: { type: String as PropType<MonthFormat>, default: undefined },
    hebrewMonthFormat: { type: String as PropType<MonthFormat>, default: undefined },
    hebrewMonthNumbering: { type: String as PropType<HebrewMonthNumbering>, default: undefined },
    monthLeadingZero: optionalBoolean,
    rounded: optionalBoolean,
    headerBorder: optionalBoolean,
    primaryColor: { type: String, default: undefined },
    theme: { type: String as PropType<Theme>, default: undefined },
    size: { type: String as PropType<PickerSize>, default: undefined },
    compact: optionalBoolean,
    closeOnSelect: optionalBoolean,
    rangeBehavior: { type: String as PropType<RangeBehavior>, default: undefined },
    emitPartial: optionalBoolean,
    closeOnAdjust: optionalBoolean,
    singleDayRange: optionalBoolean,
    presets: { type: [Boolean, Array] as PropType<boolean | RangePreset[]>, default: undefined },
    labels: { type: Object as PropType<Partial<PickerLabels>>, default: undefined },
    // null = any type: an element is not a plain object
    appendTo: { type: null as unknown as PropType<PickerOptions['appendTo']>, default: undefined },
    zIndex: { type: Number, default: undefined },
    placeholder: { type: String, default: '' },
    name: { type: String, default: undefined },
    id: { type: String, default: undefined },
    autocomplete: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    inputAttrs: { type: Object as PropType<FieldOptions['inputAttrs']>, default: undefined }
  },
  emits: {
    'update:modelValue': (_value: WrapperValue) => true,
    change: (_result: PickerResult) => true,
    rangeStart: (_start: ISODate) => true,
    clear: () => true,
    open: () => true,
    close: (_reason: CloseReason) => true
  },
  setup(props, { emit, attrs }) {
    const hostRef = ref<HTMLElement | null>(null);
    let view: DatePicker | DateInput | null = null;

    const onSelect = (r: PickerResult) => {
      emit('update:modelValue', resultValue(r));
      emit('change', r);
    };

    const live = () => ({ ...pickLive(props), inputAttrs: { ...ariaAttrs(attrs), ...props.inputAttrs } });

    const build = () => {
      if (!hostRef.value) return;
      view?.destroy();
      const opts = {
        ...pickOptions(props),
        ...live(),
        value: props.modelValue,
        onSelect,
        onRangeStart: (start: ISODate) => emit('rangeStart', start),
        onClear: () => emit('clear'),
        onOpen: () => emit('open'),
        onClose: (reason: CloseReason) => emit('close', reason)
      };
      view = props.inline
        ? new DatePicker(opts).mount(hostRef.value)
        : new DateInput(opts).mount(hostRef.value);
    };

    onMounted(build);
    onBeforeUnmount(() => view?.destroy());
    // Rebuild only when a plain option changes. The rest updates in place, so typing
    // and an open calendar survive.
    watch(() => JSON.stringify([props.inline, pickOptions(props)]), build);
    watch(() => Object.values(pickLive(props)), () => view?.update(live()), { deep: true });
    watch(() => props.modelValue, (v) => view?.setValue(v ?? null), { deep: true });
    // Attributes aren't reactive; a change of them re-renders the component.
    let aria = JSON.stringify(ariaAttrs(attrs));
    onUpdated(() => {
      const now = JSON.stringify(ariaAttrs(attrs));
      if (now === aria) return;
      aria = now;
      view?.update(live());
    });

    return () => {
      const rest = Object.fromEntries(Object.entries(attrs).filter(([k]) => props.inline || !k.startsWith('aria-')));
      if (props.inline && props.id) rest.id = props.id;
      return h('div', { ref: hostRef, ...rest, class: [props.inline ? 'hdp-host' : 'hdp-input-host', attrs.class] });
    };
  }
});

export default HebrewDatePicker;
export * from '../core/index';
