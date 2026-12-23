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
  type AfterViewInit
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { DatePicker } from '../core/picker';
import { DateInput } from '../core/date-input';
import { pickOptions, resultValue, type WrapperOptions, type WrapperValue } from '../shared/bind';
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

  @Input() value: WrapperValue = null;
  @Input() calendar?: CalendarType;
  @Input() mode: SelectionMode = 'single';
  @Input() precision: Precision = 'day';
  @Input() inline = false;
  @Input() disabled = false;
  @Input() displayCalendar?: CalendarType;
  @Input() openOnInputClick?: boolean;
  @Input() iconOnly?: boolean;
  @Input() allowInput?: boolean;
  @Input() placeholder = '';
  @Input() min: ISODate | null = null;
  @Input() max: ISODate | null = null;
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

  @Output() valueChange = new EventEmitter<WrapperValue>();
  @Output() change = new EventEmitter<PickerResult>();

  private view: DatePicker | DateInput | null = null;
  private sig = '';
  private onCVAChange: (v: WrapperValue) => void = () => {};
  private onTouched: () => void = () => {};

  ngAfterViewInit(): void {
    this.build();
  }

  ngOnChanges(): void {
    if (!this.view) return; // first build happens in ngAfterViewInit
    if (this.signature() !== this.sig) {
      this.build();
    } else {
      this.view.setValue(this.value ?? null);
      this.view.setDisabled(this.disabled);
    }
  }

  ngOnDestroy(): void {
    this.view?.destroy();
  }

  // ControlValueAccessor
  writeValue(v: WrapperValue): void {
    this.value = v;
    this.view?.setValue(v ?? null);
  }
  registerOnChange(fn: (v: WrapperValue) => void): void { this.onCVAChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    this.view?.setDisabled(disabled);
  }

  /** Changes when the picker has to be rebuilt (not for the value / `disabled`). */
  private signature(): string {
    return JSON.stringify([this.inline, pickOptions(this), this.placeholder]);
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
      disabled: this.disabled,
      value: this.value,
      onSelect: (r: PickerResult) => this.emit(r)
    };
    this.view = this.inline
      ? new DatePicker(opts).mount(this.host.nativeElement)
      : new DateInput({ ...opts, placeholder: this.placeholder }).mount(this.host.nativeElement);
  }
}

export * from '../core/index';
