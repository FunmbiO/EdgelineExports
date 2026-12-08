import Link from "next/link";
import { INVENTORY_FILTERS, type InventoryFilter } from "@/types/vehicle";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function FilterBar({ active }: { active: InventoryFilter }) {
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <nav aria-label="Filter inventory" className="flex flex-wrap gap-x-7 gap-y-1 border-b border-line">
      {INVENTORY_FILTERS.map((filter) => {
        const isActive = filter.value === active;
        return (
          <Link
            key={filter.value}
            href={filter.value === "all" ? "/inventory" : `/inventory?filter=${filter.value}`}
            scroll={false}
            aria-current={isActive ? "page" : undefined}
            className={`-mb-px inline-flex min-h-[48px] items-center border-b-2 text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
              isActive ? "border-edgeline-red text-ink" : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {t.inventoryFilters[filter.value]}
          </Link>
        );
      })}
    </nav>
  );
}
