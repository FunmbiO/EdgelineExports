import type { UseFormRegisterReturn } from "react-hook-form";

export default function FormTextarea({
  label,
  registration,
  error,
  placeholder,
  rows = 4,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <div>
      <label
        htmlFor={registration.name}
        className="ui-label block"
      >
        {label}
      </label>
      <textarea
        id={registration.name}
        rows={rows}
        placeholder={placeholder}
        {...registration}
        className="field mt-1 resize-none"
      />
      {error && <p className="mt-1.5 text-xs text-edgeline-red">{error}</p>}
    </div>
  );
}
