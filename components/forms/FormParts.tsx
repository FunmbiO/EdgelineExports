import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { FieldLabel, FieldMessages, describedBy } from "@/components/forms/FormField";

export function FormSection({ title, children, level = 3 }: { title: string; children: ReactNode; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section>
      <Heading className="mb-6 flex items-baseline gap-3 border-t border-ink pt-4 font-serif text-[1.6rem] font-light leading-tight text-ink">
        {title}
      </Heading>
      {children}
    </section>
  );
}

/** Mileage number plus a km/miles select on one row. */
export function MileageField({
  label,
  optional,
  placeholder,
  unitLabel,
  units,
  mileage,
  unit,
  error,
}: {
  label: string;
  optional?: string;
  placeholder?: string;
  unitLabel: string;
  units: { km: string; mi: string };
  mileage: UseFormRegisterReturn;
  unit: UseFormRegisterReturn;
  error?: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={mileage.name} label={label} optional={optional} />
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
        <input
          id={mileage.name}
          inputMode="numeric"
          placeholder={placeholder}
          maxLength={12}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(mileage.name, undefined, error)}
          {...mileage}
          className="field"
        />
        <select aria-label={unitLabel} {...unit} className="field cursor-pointer">
          <option value="km">{units.km}</option>
          <option value="mi">{units.mi}</option>
        </select>
      </div>
      <FieldMessages name={mileage.name} error={error} />
    </div>
  );
}

export function SubmitRow({
  error,
  busy,
  label,
  busyLabel,
  note,
}: {
  error: string | null;
  busy: boolean;
  label: string;
  busyLabel: string;
  note?: ReactNode;
}) {
  return (
    <div className="border-t border-line pt-8">
      {error && (
        <p role="alert" className="mb-5 text-sm text-edgeline-red">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} aria-busy={busy} className="btn btn-primary w-full sm:w-auto sm:min-w-[260px]">
        {busy ? busyLabel : label}
      </button>
      {note && <p className="mt-4 max-w-[60ch] text-xs text-ink-muted">{note}</p>}
    </div>
  );
}
