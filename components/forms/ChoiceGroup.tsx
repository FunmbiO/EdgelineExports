import type { UseFormRegisterReturn } from "react-hook-form";

/** A radio group: stacked rows for longer answers, or an inline row of short ones. */
export default function ChoiceGroup({
  legend,
  name,
  options,
  registration,
  error,
  inline = false,
}: {
  legend: string;
  name: string;
  options: readonly { value: string; label: string }[];
  registration: UseFormRegisterReturn;
  error?: string;
  inline?: boolean;
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined} aria-invalid={error ? true : undefined}>
      <legend className="ui-label mb-3">{legend}</legend>
      <div className={inline ? "flex flex-wrap gap-2" : "grid gap-2 sm:grid-cols-2"}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-[48px] cursor-pointer items-center gap-3 border border-line px-4 py-3 text-[15px] text-ink transition-colors hover:border-ink has-[:checked]:border-ink has-[:checked]:bg-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
              inline ? "flex-1 whitespace-nowrap sm:flex-none" : ""
            }`}
          >
            <input type="radio" value={option.value} {...registration} className="h-4 w-4 shrink-0 accent-[#c41e2a]" />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-xs text-edgeline-red">
          {error}
        </p>
      )}
    </fieldset>
  );
}
