import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  ReactNode,
} from 'react';

interface FieldShellProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Render the input without its visible label (label stays for a11y). */
  hideLabel?: boolean;
  children?: ReactNode;
}

function FieldShell({ label, error, hint, required, hideLabel, children }: FieldShellProps) {
  return (
    <label className="field">
      {!hideLabel && (
        <span className="field-label">
          {label}
          {required && <span className="field__required">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <p className="field__error">{error}</p>
      ) : hint ? (
        <p className="field__hint">{hint}</p>
      ) : null}
    </label>
  );
}

const inputClass = (error?: string, highlighted?: boolean) =>
  `input ${error ? 'input--error' : ''}${highlighted ? ' field-flash' : ''}`;

export function TextField({
  label,
  error,
  hint,
  required,
  highlighted,
  hideLabel,
  ...props
}: FieldShellProps & { highlighted?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} hideLabel={hideLabel}>
      <input className={inputClass(error, highlighted)} {...props} />
    </FieldShell>
  );
}

interface EmailDomainFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Fixed domain suffix shown inside the field, e.g. "@silvertours.com". */
  domain: string;
  /** The editable local part only (kept as a full email in the form model). */
  value: string;
  onChange: (localPart: string) => void;
}

/** Email input with a fixed, non-editable domain suffix (Google/Microsoft style). */
export function EmailDomainField({
  label,
  error,
  hint,
  required,
  domain,
  value,
  onChange,
  ...props
}: EmailDomainFieldProps) {
  const suffix = domain.startsWith('@') ? domain : `@${domain}`;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required}>
      <div
        className={`input field-domain ${error ? 'input--error field-domain--error' : ''}`}
        dir="ltr"
      >
        <input
          className="field-domain__input"
          type="text"
          inputMode="email"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...props}
        />
        <span className="field-domain__suffix" aria-hidden="true">
          {suffix}
        </span>
      </div>
    </FieldShell>
  );
}

export function NumberField({
  label,
  error,
  hint,
  required,
  hideLabel,
  ...props
}: FieldShellProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} hideLabel={hideLabel}>
      <input type="number" inputMode="decimal" step="any" className={inputClass(error)} {...props} />
    </FieldShell>
  );
}

import { ModernDatePicker } from './ModernDatePicker';

/**
 * Date field powered by the shared ModernDatePicker component (keeps the
 * native `<input type="date">` props contract — callers don't change).
 */
export function DateField({
  label,
  error,
  hint,
  required,
  highlighted,
  hideLabel,
  ...props
}: FieldShellProps & { highlighted?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} hideLabel={hideLabel}>
      <ModernDatePicker block className={inputClass(error, highlighted)} {...props} />
    </FieldShell>
  );
}

import { ModernSelect } from './ModernSelect';

/**
 * Dropdown powered by the shared ModernSelect component (keeps the
 * native `<select>` props contract — callers don't change).
 */
export function SelectField({
  label,
  error,
  hint,
  required,
  highlighted,
  hideLabel,
  children,
  ...props
}: FieldShellProps & { highlighted?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} hideLabel={hideLabel}>
      <ModernSelect block className={inputClass(error, highlighted)} {...props}>
        {children}
      </ModernSelect>
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  required,
  hideLabel,
  ...props
}: FieldShellProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} hideLabel={hideLabel}>
      <textarea className={`${inputClass(error)} input--textarea`} {...props} />
    </FieldShell>
  );
}
