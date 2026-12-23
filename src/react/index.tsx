// React wrapper.
import { useRef, useEffect } from 'react';
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { pickOptions, resultValue, type WrapperOptions, type WrapperValue } from '../shared/bind';
import type { PickerResult } from '../core/types';

export interface HebrewDatePickerProps extends WrapperOptions {
  value?: WrapperValue;
  onChange?: (value: WrapperValue, result: PickerResult) => void;
  /** Render the calendar in place instead of an input that opens it. Default false. */
  inline?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function HebrewDatePicker(props: HebrewDatePickerProps) {
  const { value = null, onChange, inline = false, disabled = false, placeholder = '', className } = props;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<DatePicker | DateInput | null>(null);
  // Read at call time, so a new inline `onChange` on every render — the usual way
  // to write it — doesn't rebuild the picker and close it mid-selection.
  const latest = useRef({ value, onChange, disabled });
  latest.current = { value, onChange, disabled };

  // Rebuild only when an option changes; the value and `disabled` update in place.
  const options = pickOptions(props);
  useEffect(() => {
    if (!hostRef.current) return;
    const opts = {
      ...options,
      disabled: latest.current.disabled,
      value: latest.current.value,
      onSelect: (r: PickerResult) => latest.current.onChange?.(resultValue(r), r)
    };
    const view = inline
      ? new DatePicker(opts).mount(hostRef.current)
      : new DateInput({ ...opts, placeholder }).mount(hostRef.current);
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline, JSON.stringify(options), placeholder]);

  // By content: `value={{ start, end }}` written inline is a new object each time.
  useEffect(() => {
    viewRef.current?.setValue(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(value)]);
  useEffect(() => {
    viewRef.current?.setDisabled(disabled);
  }, [disabled]);

  return <div ref={hostRef} className={className ?? (inline ? 'hdp-host' : 'hdp-input-host')} />;
}

export default HebrewDatePicker;
export * from '../core/index';
