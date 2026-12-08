import Link from "next/link";
import type { InventoryFilter } from "@/types/vehicle";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

export default async function Pagination({
  page,
  totalPages,
  filter,
}: {
  page: number;
  totalPages: number;
  filter: InventoryFilter;
}) {
  if (totalPages <= 1) return null;

  const locale = await getLocale();
  const t = getDictionary(locale);

  const hrefFor = (targetPage: number) => {
    const params = new URLSearchParams();
    if (filter !== "all") params.set("filter", filter);
    if (targetPage > 1) params.set("page", String(targetPage));
    const query = params.toString();
    return query ? `/inventory?${query}` : "/inventory";
  };

  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center gap-8 border-t border-line pt-5 text-xs font-semibold uppercase tracking-[0.16em]">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className="inline-flex min-h-[44px] items-center text-ink hover:text-[color:var(--red-text)]">
          {t.inventory.prev}
        </Link>
      ) : (
        <span aria-disabled="true" className="inline-flex min-h-[44px] items-center text-ink-muted">{t.inventory.prev}</span>
      )}

      <span className="order-first mr-auto font-serif text-lg font-normal normal-case tracking-normal text-ink tabular-nums">
        {t.inventory.pageOf.replace("{page}", String(page)).replace("{total}", String(totalPages))}
      </span>

      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className="inline-flex min-h-[44px] items-center text-ink hover:text-[color:var(--red-text)]">
          {t.inventory.next}
        </Link>
      ) : (
        <span aria-disabled="true" className="inline-flex min-h-[44px] items-center text-ink-muted">{t.inventory.next}</span>
      )}
    </nav>
  );
}
