export default function ComparisonCard({
  title,
  description,
  steps,
}: {
  title: string;
  description: string;
  steps: string[];
}) {
  return (
    <div className="border-t border-ink pt-5">
      <h2 className="font-serif text-[clamp(1.8rem,3vw,2.4rem)] font-light leading-[1.1] text-ink">{title}</h2>
      <p className="mt-2 text-ink-soft">{description}</p>

      <ol className="mt-6">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-5 border-t border-line py-3.5">
            <span className="w-6 shrink-0 font-serif text-lg tabular-nums text-ink-muted">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="text-ink">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
