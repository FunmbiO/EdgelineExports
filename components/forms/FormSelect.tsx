import type { UseFormRegisterReturn } from "react-hook-form";

export default function FormSelect({
  label,
  options,
  registration,
  error,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  registration: UseFormRegisterReturn;
  error?: string;
}) {
  return (
    <div>
      <label
        htmlFor={registration.name}
        className="ui-label block"
      >
        {label}
      </label>
      <select
        id={registration.name}
        {...registration}
        className="field mt-1 cursor-pointer"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-xs text-edgeline-red">{error}</p>}
    </div>
  );
}
