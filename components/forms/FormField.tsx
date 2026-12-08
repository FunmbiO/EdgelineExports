import type { UseFormRegisterReturn } from "react-hook-form";

export default function FormField({
  label,
  registration,
  error,
  type = "text",
  placeholder,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label
        htmlFor={registration.name}
        className="ui-label block"
      >
        {label}
      </label>
      <input
        id={registration.name}
        type={type}
        placeholder={placeholder}
        {...registration}
        className="field mt-1"
      />
      {error && <p className="mt-1.5 text-xs text-edgeline-red">{error}</p>}
    </div>
  );
}
