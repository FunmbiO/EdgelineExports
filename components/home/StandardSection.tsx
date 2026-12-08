import TrustSignals from "@/components/inventory/TrustSignals";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function StandardSection() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <section className="site-wrap site-section">
      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-24">
        <h2 className="site-h2 max-w-[14ch]">{t.home.standardTitle}</h2>
        <TrustSignals layout="list" />
      </div>
    </section>
  );
}
