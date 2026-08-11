import type { ReactNode } from 'react';

/** حقل نصي من سطر واحد. */
export function TextField({
  name,
  label,
  defaultValue,
  hint,
  maxLength,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultValue?: string;
  readonly hint?: string;
  readonly maxLength?: number;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <input
        className="field-input"
        defaultValue={defaultValue ?? ''}
        id={name}
        maxLength={maxLength}
        name={name}
        type="text"
      />
      {hint === undefined ? null : <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** حقل نصي متعدد الأسطر. */
export function TextAreaField({
  name,
  label,
  defaultValue,
  hint,
  maxLength,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultValue?: string;
  readonly hint?: string;
  readonly maxLength?: number;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <textarea
        className="field-input min-h-24"
        defaultValue={defaultValue ?? ''}
        id={name}
        maxLength={maxLength}
        name={name}
      />
      {hint === undefined ? null : <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** حقل رقمي بحدود دنيا وعليا. */
export function NumberField({
  name,
  label,
  defaultValue,
  min,
  max,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultValue: number;
  readonly min: number;
  readonly max: number;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <input
        className="field-input"
        defaultValue={defaultValue}
        id={name}
        max={max}
        min={min}
        name={name}
        type="number"
      />
    </div>
  );
}

/** خانة اختيار للتفعيل والتعطيل. */
export function CheckboxField({
  name,
  label,
  defaultChecked,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultChecked: boolean;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-200" htmlFor={name}>
      <input
        className="size-4 rounded border-white/20 bg-surface"
        defaultChecked={defaultChecked}
        id={name}
        name={name}
        type="checkbox"
      />
      {label}
    </label>
  );
}

/** قائمة اختيار من قيم محدّدة. */
export function SelectField({
  name,
  label,
  defaultValue,
  options,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultValue: string;
  readonly options: readonly (readonly [string, string])[];
}) {
  return (
    <div>
      <label className="field-label" htmlFor={name}>
        {label}
      </label>
      <select className="field-input" defaultValue={defaultValue} id={name} name={name}>
        {options.map(([value, optionLabel]) => (
          <option key={value} value={value}>
            {optionLabel}
          </option>
        ))}
      </select>
    </div>
  );
}

/** بطاقة تجميع لمجموعة حقول مترابطة. */
export function SettingsCard({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="card">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
