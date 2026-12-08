import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import SourceACarForm from "@/components/forms/SourceACarForm";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Car Sourcing Service – We Find Your Next Vehicle",
  description:
    "Looking for a specific luxury, performance or exotic car? Tell Edgeline Exports the make, model and spec you want and we'll source it from our network across Canada and the US.",
  path: "/source-a-car",
});

export default async function SourceACarPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="bg-surface">
      <PageHeader
        label={t.pageHeaders.sourceACar.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: t.pageHeaders.sourceACar.label, path: "/source-a-car" }]}
        title={t.pageHeaders.sourceACar.title}
        subtitle={t.pageHeaders.sourceACar.subtitle}
      />
      <div className="site-wrap site-section">
        <div className="max-w-3xl">
        <SourceACarForm locale={locale} />
        </div>
      </div>
    </div>
  );
}
