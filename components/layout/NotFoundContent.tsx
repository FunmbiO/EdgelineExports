import Link from "next/link";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function NotFoundContent() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="bg-surface">
      <div className="site-wrap flex min-h-[70vh] flex-col justify-center py-20">
        <p className="ui-label">404</p>
        <h1 className="mt-4 max-w-[16ch] font-serif text-[clamp(2.6rem,7vw,5.6rem)] font-light leading-[0.98] tracking-[-0.02em] text-ink">
          {t.notFound.title}
        </h1>
        <p className="mt-6 max-w-[44ch] text-ink-soft">{t.notFound.description}</p>
        <div className="mt-10 flex flex-wrap gap-4">
          <Link href="/" className="btn btn-primary">
            {t.notFound.backToHome}
          </Link>
          <Link href="/inventory" className="btn">
            {t.notFound.browseInventory}
          </Link>
        </div>
      </div>
    </div>
  );
}
