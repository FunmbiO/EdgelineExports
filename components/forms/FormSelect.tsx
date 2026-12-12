import type { UseFormRegisterReturn } from "react-hook-form";
import { FieldLabel, FieldMessages, describedBy } from "@/components/forms/FormField";

export default function FormSelect({
  label,
  options,
  registration,
  error,
  placeholder,
  optional,
  hint,
  autoComplete,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  registration: UseFormRegisterReturn;
  error?: string;
  /** An empty first option, e.g. "Select province". */
  placeholder?: string;
  optional?: string;
  hint?: string;
  autoComplete?: string;
}) {
  const name = registration.name;
  return (
    <div>
      <FieldLabel htmlFor={name} label={label} optional={optional} />
      <select
        id={name}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, hint, error)}
        {...registration}
        className="field mt-1 cursor-pointer"
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldMessages name={name} hint={hint} error={error} />
    </div>
  );
}
