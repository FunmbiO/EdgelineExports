import type { Metadata } from "next";
import PageHeader from "@/components/layout/PageHeader";
import ComparisonCard from "@/components/sell/ComparisonCard";
import SellYourCarForm from "@/components/forms/SellYourCarForm";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Sell Your Car – Outright Purchase or Consignment",
  description:
    "Sell your luxury or performance car to Edgeline Exports. Get a firm cash offer within 24 hours, or consign it with us and we market it to buyers across Canada and the US.",
  path: "/sell-your-car",
});

export default async function SellYourCarPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="bg-surface">
      <PageHeader
        label={t.pageHeaders.sellYourCar.label}
        crumbs={[{ name: t.footer.home, path: "/" }, { name: t.pageHeaders.sellYourCar.label, path: "/sell-your-car" }]}
        title={t.pageHeaders.sellYourCar.title}
        subtitle={t.pageHeaders.sellYourCar.subtitle}
      />

      <div className="mx-auto max-w-6xl px-4 py-16 md:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <ComparisonCard
            title={t.comparisonCard.outrightTitle}
            description={t.comparisonCard.outrightDescription}
            steps={[...t.comparisonCard.outrightSteps]}
          />
          <ComparisonCard
            title={t.comparisonCard.consignmentTitle}
            description={t.comparisonCard.consignmentDescription}
            steps={[...t.comparisonCard.consignmentSteps]}
          />
        </div>

        <div className="mx-auto mt-16 max-w-3xl">
          <SellYourCarForm locale={locale} />
        </div>
      </div>
    </div>
  );
}
