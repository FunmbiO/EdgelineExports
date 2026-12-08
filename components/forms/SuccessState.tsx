import { getDictionary, type Locale } from "@/lib/i18n/dictionary";

export default function SuccessState({
  reference,
  message,
  locale,
}: {
  reference: string;
  message: string;
  locale: Locale;
}) {
  const t = getDictionary(locale);

  return (
    <div className="fade-up border-b border-t border-b-line border-t-ink py-10">
      <h3 className="font-serif text-[2.2rem] font-light leading-tight text-ink">{t.forms.requestReceived}</h3>
      <p className="mt-3 max-w-md text-ink-soft">{message}</p>
      <p className="mt-8 flex max-w-sm items-baseline justify-between gap-4 border-t border-line pt-3">
        <span className="ui-label">{t.forms.reference}</span>
        <span className="font-serif text-lg tabular-nums text-ink">{reference}</span>
      </p>
    </div>
  );
}
