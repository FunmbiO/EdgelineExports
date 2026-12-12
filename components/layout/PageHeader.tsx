import type { ReactNode } from "react";
import Breadcrumbs from "@/components/layout/Breadcrumbs";
import type { Crumb } from "@/lib/seo/json-ld";

export default function PageHeader({
  label,
  title,
  subtitle,
  crumbs,
  actions,
}: {
  label: string;
  title: string;
  subtitle?: string;
  crumbs?: Crumb[];
  /** Call-to-action buttons under the subtitle. */
  actions?: ReactNode;
}) {
  return (
    <div className="border-b border-line bg-surface">
      <div className="site-wrap pb-10 pt-6 sm:pb-14 lg:pb-20">
        {crumbs && crumbs.length > 1 && <Breadcrumbs crumbs={crumbs} />}
        <div className="mt-10 grid gap-6 sm:mt-14 lg:mt-20 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-24">
          <div>
            <p className="ui-label">{label}</p>
            <h1 className="mt-4 font-serif text-[clamp(2.6rem,7vw,5.6rem)] font-light leading-[0.98] tracking-[-0.02em] text-ink">
              {title}
            </h1>
          </div>
          {(subtitle || actions) && (
            <div>
              {subtitle && <p className="max-w-[44ch] text-base text-ink-soft sm:text-[17px]">{subtitle}</p>}
              {actions && <div className="mt-6 flex flex-col gap-3 sm:flex-row">{actions}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
