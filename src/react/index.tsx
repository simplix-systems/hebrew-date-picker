// React wrapper.
import { useRef, useEffect, type AriaAttributes } from 'react';
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { ariaAttrs, pickLive, pickOptions, resultValue, type WrapperOptions, type WrapperValue } from '../shared/bind';
import type { CloseReason, ISODate, PickerResult, PickerValue } from '../core/types';

/** `aria-*` props go to the input field. */
export interface HebrewDatePickerProps extends WrapperOptions, AriaAttributes {
  value?: PickerValue;
  onChange?: (value: WrapperValue, result: PickerResult) => void;
  /** Range mode: the first day of a new range was picked. */
  onRangeStart?: (start: ISODate) => void;
  /** The user emptied the value. */
  onClear?: () => void;
  onOpen?: () => void;
  onClose?: (reason: CloseReason) => void;
  /** Render the calendar in place instead of an input that opens it. Default false. */
  inline?: boolean;
  className?: string;
}

export function HebrewDatePicker(props: HebrewDatePickerProps) {
  const { value = null, inline = false, className } = props;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<DatePicker | DateInput | null>(null);
  const aria = ariaAttrs(props);
  const live = { ...pickLive(props), inputAttrs: { ...aria, ...props.inputAttrs } };
  // Read at call time, so a new inline `onChange` on every render — the usual way
  // to write it — doesn't rebuild the picker and close it mid-selection.
  const latest = useRef({ props, live, value });
  latest.current = { props, live, value };

  // Rebuild only when a plain option changes; the rest updates in place.
  const options = pickOptions(props);
  useEffect(() => {
    if (!hostRef.current) return;
    const opts = {
      ...options,
      ...latest.current.live,
      value: latest.current.value,
      onSelect: (r: PickerResult) => latest.current.props.onChange?.(resultValue(r), r),
      onRangeStart: (start: ISODate) => latest.current.props.onRangeStart?.(start),
      onClear: () => latest.current.props.onClear?.(),
      onOpen: () => latest.current.props.onOpen?.(),
      onClose: (reason: CloseReason) => latest.current.props.onClose?.(reason)
    };
    const view = inline
      ? new DatePicker(opts).mount(hostRef.current)
      : new DateInput(opts).mount(hostRef.current);
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline, JSON.stringify(options)]);

  // By content: `value={{ start, end }}` written inline is a new object each time.
  useEffect(() => {
    viewRef.current?.setValue(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(value)]);
  // By identity — that is all there is for functions — except what is plain data.
  useEffect(() => {
    viewRef.current?.update(latest.current.live);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ...Object.values(pickLive({ ...props, disabledDates: undefined, inputAttrs: undefined })),
    JSON.stringify([props.disabledDates, live.inputAttrs])
  ]);

  return <div ref={hostRef} className={className ?? (inline ? 'hdp-host' : 'hdp-input-host')} />;
}

export default HebrewDatePicker;
export * from '../core/index';
