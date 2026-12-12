import type { UseFormRegisterReturn } from "react-hook-form";
import { FieldLabel, FieldMessages, describedBy } from "@/components/forms/FormField";

export default function FormTextarea({
  label,
  registration,
  error,
  placeholder,
  rows = 4,
  optional,
  hint,
  maxLength,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  placeholder?: string;
  rows?: number;
  optional?: string;
  hint?: string;
  maxLength?: number;
}) {
  const name = registration.name;
  return (
    <div>
      <FieldLabel htmlFor={name} label={label} optional={optional} />
      <textarea
        id={name}
        rows={rows}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(name, hint, error)}
        {...registration}
        className="field mt-1 resize-none"
      />
      <FieldMessages name={name} hint={hint} error={error} />
    </div>
  );
}
