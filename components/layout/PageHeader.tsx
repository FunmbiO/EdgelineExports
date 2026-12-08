import Breadcrumbs from "@/components/layout/Breadcrumbs";
import type { Crumb } from "@/lib/seo/json-ld";

export default function PageHeader({
  label,
  title,
  subtitle,
  crumbs,
}: {
  label: string;
  title: string;
  subtitle?: string;
  crumbs?: Crumb[];
}) {
  return (
    <div className="border-b border-theme-border bg-surface px-4 py-16 text-center md:px-8 md:py-24">
      {crumbs && crumbs.length > 1 && (
        <Breadcrumbs crumbs={crumbs} className="mb-8 flex justify-center" />
      )}
      <p className="font-condensed text-sm uppercase tracking-[0.3em] text-edgeline-red">
        {label}
      </p>
      <h1 className="mt-3 text-balance font-heading text-4xl text-surface-foreground sm:text-5xl md:text-6xl">
        {title}
      </h1>
      {subtitle && (
        <p className="mx-auto mt-4 max-w-xl font-body text-surface-foreground/60">{subtitle}</p>
      )}
    </div>
  );
}
