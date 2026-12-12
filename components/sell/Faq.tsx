/** Native disclosure elements: keyboard and screen-reader friendly with no script. */
export default function Faq({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <div className="border-t border-ink">
      {items.map((item) => (
        <details key={item.q} className="group border-b border-line">
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-6 py-4 text-[17px] text-ink [&::-webkit-details-marker]:hidden">
            <span className="font-serif text-[1.25rem] font-light leading-snug sm:text-[1.35rem]">{item.q}</span>
            <span aria-hidden="true" className="relative h-3.5 w-3.5 shrink-0">
              <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-ink" />
              <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-ink transition-transform group-open:scale-y-0" />
            </span>
          </summary>
          <p className="max-w-[68ch] pb-6 pr-8 text-ink-soft">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
