// Vue 3 wrapper (works in Nuxt 3 — import client-side or via a plugin).
import { defineComponent, h, ref, onMounted, onBeforeUnmount, watch, type PropType } from 'vue';
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { pickOptions, resultValue, type WrapperValue } from '../shared/bind';
import type {
  CalendarType,
  SelectionMode,
  Precision,
  LangOption,
  Theme,
  TimeFormat,
  TimeStyle,
  PickerSize,
  PickerResult,
  PickerLabels,
  RangePreset,
  ISODate
} from '../core/types';

// `default: undefined` keeps an absent boolean prop unset (Vue would make it
// `false`), so the global config still applies.
const optionalBoolean = { type: Boolean, default: undefined };

export const HebrewDatePicker = defineComponent({
  name: 'HebrewDatePicker',
  props: {
    modelValue: { type: [String, Object] as PropType<WrapperValue>, default: null },
    calendar: { type: String as PropType<CalendarType>, default: undefined },
    mode: { type: String as PropType<SelectionMode>, default: 'single' },
    precision: { type: String as PropType<Precision>, default: 'day' },
    inline: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    min: { type: String as PropType<ISODate>, default: null },
    max: { type: String as PropType<ISODate>, default: null },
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
    rounded: optionalBoolean,
    headerBorder: optionalBoolean,
    primaryColor: { type: String, default: undefined },
    theme: { type: String as PropType<Theme>, default: undefined },
    size: { type: String as PropType<PickerSize>, default: undefined },
    compact: optionalBoolean,
    closeOnSelect: optionalBoolean,
    presets: { type: [Boolean, Array] as PropType<boolean | RangePreset[]>, default: undefined },
    labels: { type: Object as PropType<Partial<PickerLabels>>, default: undefined },
    placeholder: { type: String, default: '' }
  },
  emits: {
    'update:modelValue': (_value: WrapperValue) => true,
    change: (_result: PickerResult) => true
  },
  setup(props, { emit }) {
    const hostRef = ref<HTMLElement | null>(null);
    let view: DatePicker | DateInput | null = null;

    const onSelect = (r: PickerResult) => {
      emit('update:modelValue', resultValue(r));
      emit('change', r);
    };

    const build = () => {
      if (!hostRef.value) return;
      view?.destroy();
      const opts = { ...pickOptions(props), disabled: props.disabled, value: props.modelValue, onSelect };
      view = props.inline
        ? new DatePicker(opts).mount(hostRef.value)
        : new DateInput({ ...opts, placeholder: props.placeholder }).mount(hostRef.value);
    };

    onMounted(build);
    onBeforeUnmount(() => view?.destroy());
    // Rebuild only when an option changes. The value and `disabled` update in
    // place, so typing and an open calendar survive.
    watch(() => JSON.stringify([props.inline, pickOptions(props), props.placeholder]), build);
    watch(() => props.modelValue, (v) => view?.setValue(v ?? null), { deep: true });
    watch(() => props.disabled, (off) => view?.setDisabled(off));

    return () => h('div', { ref: hostRef, class: props.inline ? 'hdp-host' : 'hdp-input-host' });
  }
});

export default HebrewDatePicker;
export * from '../core/index';
