// Angular wrapper — a standalone component + ControlValueAccessor.
// Works with Angular 15+ (standalone components). Import directly:
//   import { HebrewDatePickerComponent } from '@simplix-systems/hebrew-date-picker/angular';
import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  forwardRef,
  ChangeDetectionStrategy,
  type OnChanges,
  type OnDestroy,
  type SimpleChanges,
  type AfterViewInit
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { pickLive, pickOptions, resultValue, type WrapperOptions, type WrapperValue } from '../shared/bind';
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

@Component({
  selector: 'hebrew-date-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A single host element; the core mounts either the inline calendar or the
  // input field (icon + clear + masked typing) into it.
  template: `<div #host [class]="inline ? 'hdp-host' : 'hdp-input-host'"></div>`,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => HebrewDatePickerComponent),
      multi: true
    }
  ]
})
export class HebrewDatePickerComponent
  implements WrapperOptions, AfterViewInit, OnChanges, OnDestroy, ControlValueAccessor
{
  @ViewChild('host', { static: true }) host!: ElementRef<HTMLElement>;

  @Input() value: PickerValue = null;
  @Input() calendar?: CalendarType;
  @Input() mode: SelectionMode = 'single';
  @Input() precision: Precision = 'day';
  @Input() inline = false;
  @Input() disabled = false;
  @Input() readonly = false;
  @Input() displayCalendar?: CalendarType;
  @Input() openOnInputClick?: boolean;
  @Input() iconOnly?: boolean;
  @Input() allowInput?: boolean;
  @Input() placeholder = '';
  @Input() min: ISODate | null = null;
  @Input() max: ISODate | null = null;
  @Input() disabledDates?: PickerOptions['disabledDates'];
  @Input() isDateDisabled?: PickerOptions['isDateDisabled'];
  @Input() highlightShabbat?: boolean;
  @Input() highlightHolidays?: boolean;
  @Input() showParasha?: boolean;
  @Input() outsideDays?: boolean;
  @Input() diaspora?: boolean;
  @Input() time?: boolean;
  @Input() seconds?: boolean;
  @Input() timeFormat?: TimeFormat;
  @Input() timeStyle?: TimeStyle;
  @Input() lang?: LangOption;
  @Input() locale?: string;
  @Input() gregorianMonthFormat?: MonthFormat;
  @Input() hebrewMonthFormat?: MonthFormat;
  @Input() hebrewMonthNumbering?: HebrewMonthNumbering;
  @Input() monthLeadingZero?: boolean;
  @Input() rounded?: boolean;
  @Input() headerBorder?: boolean;
  @Input() primaryColor?: string;
  @Input() theme?: Theme;
  @Input() size?: PickerSize;
  @Input() compact?: boolean;
  @Input() closeOnSelect?: boolean;
  @Input() showTooltips?: boolean;
  @Input() presets?: boolean | RangePreset[];
  @Input() labels?: Partial<PickerLabels>;
  @Input() rangeBehavior?: RangeBehavior;
  @Input() emitPartial?: boolean;
  @Input() closeOnAdjust?: boolean;
  @Input() singleDayRange?: boolean;
  @Input() appendTo?: PickerOptions['appendTo'];
  @Input() zIndex?: number;
  @Input() name?: string;
  /** `id` of the input field. (`id` would also stay on this component's element.) */
  @Input() inputId?: string;
  @Input() autocomplete?: string;
  @Input() required?: boolean;
  @Input() inputAttrs?: FieldOptions['inputAttrs'];

  @Output() valueChange = new EventEmitter<WrapperValue>();
  @Output() change = new EventEmitter<PickerResult>();
  @Output() rangeStart = new EventEmitter<ISODate>();
  @Output() clear = new EventEmitter<void>();
  @Output() open = new EventEmitter<void>();
  @Output() close = new EventEmitter<CloseReason>();

  private view: DatePicker | DateInput | null = null;
  private sig = '';
  private onCVAChange: (v: WrapperValue) => void = () => {};
  private onTouched: () => void = () => {};

  ngAfterViewInit(): void {
    this.build();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.view) return; // first build happens in ngAfterViewInit
    if (this.signature() !== this.sig) {
      this.build();
    } else {
      if ('value' in changes) this.view.setValue(this.value ?? null);
      this.view.update(this.live());
    }
  }

  ngOnDestroy(): void {
    this.view?.destroy();
  }

  // ControlValueAccessor
  writeValue(v: PickerValue): void {
    this.value = v;
    this.view?.setValue(v ?? null);
  }
  registerOnChange(fn: (v: WrapperValue) => void): void { this.onCVAChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    this.view?.setDisabled(disabled);
  }

  /** Changes when the picker has to be rebuilt (the rest updates in place). */
  private signature(): string {
    return JSON.stringify([this.inline, pickOptions(this)]);
  }

  private live() {
    return { ...pickLive(this), id: this.inputId };
  }

  private emit(r: PickerResult): void {
    const v = resultValue(r);
    this.value = v;
    this.valueChange.emit(v);
    this.change.emit(r);
    this.onCVAChange(v);
    this.onTouched();
  }

  private build(): void {
    this.view?.destroy();
    this.sig = this.signature();
    const opts = {
      ...pickOptions(this),
      ...this.live(),
      value: this.value,
      onSelect: (r: PickerResult) => this.emit(r),
      onRangeStart: (start: ISODate) => this.rangeStart.emit(start),
      onClear: () => this.clear.emit(),
      onOpen: () => this.open.emit(),
      onClose: (reason: CloseReason) => this.close.emit(reason)
    };
    this.view = this.inline
      ? new DatePicker(opts).mount(this.host.nativeElement)
      : new DateInput(opts).mount(this.host.nativeElement);
  }
}

export * from '../core/index';
