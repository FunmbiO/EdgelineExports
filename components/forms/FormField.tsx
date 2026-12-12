import type { HTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

export function FieldLabel({ htmlFor, label, optional }: { htmlFor: string; label: string; optional?: string }) {
  return (
    <label htmlFor={htmlFor} className="ui-label block">
      {label}
      {optional && <span className="ml-1.5 normal-case tracking-normal text-ink-muted">({optional})</span>}
    </label>
  );
}

export function FieldMessages({ name, hint, error }: { name: string; hint?: string; error?: string }) {
  return (
    <>
      {hint && !error && (
        <p id={`${name}-hint`} className="mt-1.5 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-xs text-edgeline-red">
          {error}
        </p>
      )}
    </>
  );
}

export function describedBy(name: string, hint?: string, error?: string): string | undefined {
  if (error) return `${name}-error`;
  return hint ? `${name}-hint` : undefined;
}

export default function FormField({
  label,
  registration,
  error,
  type = "text",
  placeholder,
  optional,
  hint,
  autoComplete,
  inputMode,
  maxLength,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  type?: string;
  placeholder?: string;
  /** Shown after the label, e.g. "optional". */
  optional?: string;
  hint?: string;
  autoComplete?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength?: number;
}) {
  const name = registration.name;
  return (
    <div>
      <FieldLabel htmlFor={name} label={label} optional={optional} />
      <input
        id={name}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, hint, error)}
        {...registration}
        className="field mt-1"
      />
      <FieldMessages name={name} hint={hint} error={error} />
    </div>
  );
}
