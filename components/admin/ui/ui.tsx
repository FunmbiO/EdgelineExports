import Link from "next/link";
import { forwardRef } from "react";
import type { VehicleStatus } from "@/types/vehicle";
import { ChevronLeftIcon } from "@/components/admin/ui/icons";

// ------------------------------------------------------------------
// Design tokens (admin). Calm dark surfaces, one accent (brand red),
// sentence-case labels, 44px touch targets on small screens.
// ------------------------------------------------------------------

export const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80";

const buttonBase = `inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-body font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 ${focusRing}`;

const buttonVariants = {
  primary: "bg-edgeline-red text-white hover:bg-edgeline-red-dark active:bg-edgeline-red-dark",
  secondary: "border border-white/12 bg-white/[0.05] text-white/90 hover:bg-white/[0.09] hover:text-white",
  ghost: "text-white/70 hover:bg-white/[0.06] hover:text-white",
  danger: "bg-red-600/90 text-white hover:bg-red-600",
  "danger-ghost": "text-red-400 hover:bg-red-500/10 hover:text-red-300",
} as const;

const buttonSizes = {
  sm: "h-9 px-3 text-[13px]",
  md: "h-11 px-4 text-sm sm:h-10",
  lg: "h-12 px-5 text-[15px]",
  icon: "h-11 w-11 sm:h-10 sm:w-10",
  "icon-sm": "h-9 w-9",
} as const;

export type ButtonVariant = keyof typeof buttonVariants;
export type ButtonSize = keyof typeof buttonSizes;

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra = "") {
  return `${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${extra}`.trim();
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, className = "", children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
});

export function LinkButton({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
  ...props
}: React.ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80 ${className}`}
    />
  );
}

// ------------------------------------------------------------------
// Status
// ------------------------------------------------------------------

const BADGE_TONES = {
  neutral: "bg-white/[0.06] text-white/75 ring-white/10",
  success: "bg-emerald-500/10 text-emerald-300 ring-emerald-400/20",
  warning: "bg-amber-500/10 text-amber-300 ring-amber-400/20",
  danger: "bg-red-500/10 text-red-300 ring-red-400/20",
  brand: "bg-edgeline-red/15 text-red-200 ring-edgeline-red/30",
  info: "bg-sky-500/10 text-sky-300 ring-sky-400/20",
} as const;

const DOT_TONES: Record<keyof typeof BADGE_TONES, string> = {
  neutral: "bg-white/50",
  success: "bg-emerald-400",
  warning: "bg-amber-400",
  danger: "bg-red-400",
  brand: "bg-edgeline-red",
  info: "bg-sky-400",
};

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({
  tone = "neutral",
  dot = false,
  children,
  className = "",
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-body text-xs font-medium ring-1 ring-inset ${BADGE_TONES[tone]} ${className}`}
    >
      {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${DOT_TONES[tone]}`} />}
      {children}
    </span>
  );
}

export const VEHICLE_STATUS_META: Record<VehicleStatus, { label: string; tone: BadgeTone; description: string }> = {
  available: { label: "Available", tone: "success", description: "Listed and for sale" },
  reserved: { label: "Reserved", tone: "warning", description: "Listed, sale pending" },
  sold: { label: "Sold", tone: "brand", description: "Listed as sold" },
  draft: { label: "Draft", tone: "neutral", description: "Hidden from the website" },
};

export function VehicleStatusBadge({ status }: { status: VehicleStatus }) {
  const meta = VEHICLE_STATUS_META[status] ?? VEHICLE_STATUS_META.draft;
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

// ------------------------------------------------------------------
// Layout
// ------------------------------------------------------------------

export function PageHeader({
  title,
  description,
  actions,
  back,
  meta,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
  meta?: React.ReactNode;
}) {
  return (
    <header className="mb-6 sm:mb-8">
      {back && (
        <Link
          href={back.href}
          className={`-ml-1 mb-3 inline-flex items-center gap-1 rounded px-1 py-1 font-body text-sm text-white/60 transition-colors hover:text-white ${focusRing}`}
        >
          <ChevronLeftIcon className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        {/* Actions wrap below the title when they'd squeeze it. */}
        <div className="min-w-0 flex-1 basis-[12rem]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="font-body text-2xl font-semibold tracking-tight text-white sm:text-[1.75rem]">{title}</h1>
            {meta}
          </div>
          {description && <p className="mt-1.5 max-w-2xl font-body text-sm text-white/60">{description}</p>}
        </div>
        {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** A titled group of content. Plain by default; `card` adds a quiet surface. */
export function Section({
  title,
  description,
  actions,
  children,
  card = true,
  id,
  className = "",
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  card?: boolean;
  id?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id && title ? `${id}-title` : undefined}
      className={`${card ? "rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-6" : ""} scroll-mt-24 ${className}`}
    >
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 id={id ? `${id}-title` : undefined} className="font-body text-base font-semibold text-white">
                {title}
              </h2>
            )}
            {description && <p className="mt-1 font-body text-sm text-white/55">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/12 px-6 py-14 text-center">
      {icon && <div className="mb-3 text-white/35">{icon}</div>}
      <p className="font-body text-[15px] font-medium text-white">{title}</p>
      {description && <p className="mt-1 max-w-sm font-body text-sm text-white/55">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ------------------------------------------------------------------
// Forms
// ------------------------------------------------------------------

// 16px text on phones prevents iOS from zooming into focused fields.
export const inputClass =
  "block w-full min-w-0 rounded-md border border-white/12 bg-white/[0.03] px-3 py-2.5 font-body text-base text-white placeholder:text-white/30 transition-colors hover:border-white/20 focus:border-white/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-white/10 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-red-400/70 sm:text-sm";

export const selectClass = `${inputClass} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23a3a3a3%22 stroke-width=%222%22><path d=%22M6 9l6 6 6-6%22/></svg>')] bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9`;

export const checkboxClass =
  "h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-white/30 bg-transparent accent-edgeline-red";

export function Field({
  id,
  label,
  required,
  optional,
  hint,
  error,
  children,
  className = "",
  labelAside,
}: {
  id: string;
  label: React.ReactNode;
  required?: boolean;
  optional?: boolean;
  hint?: React.ReactNode;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
  labelAside?: React.ReactNode;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="font-body text-sm font-medium text-white/85">
          {label}
          {required && (
            <span className="ml-0.5 text-red-400" aria-hidden="true">
              *
            </span>
          )}
          {optional && <span className="ml-1.5 font-normal text-white/40">Optional</span>}
        </label>
        {labelAside}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 font-body text-[13px] text-red-300">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 font-body text-[13px] text-white/50">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** aria attributes that connect a control to its Field hint/error. */
export function describedBy(id: string, { error, hint }: { error?: string | null; hint?: unknown }) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}

export function Notice({
  tone = "neutral",
  title,
  children,
  action,
  className = "",
}: {
  tone?: "neutral" | "warning" | "danger" | "success";
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const tones = {
    neutral: "border-white/10 bg-white/[0.03] text-white/75",
    warning: "border-amber-400/25 bg-amber-500/[0.07] text-amber-100/90",
    danger: "border-red-400/30 bg-red-500/[0.08] text-red-100/90",
    success: "border-emerald-400/25 bg-emerald-500/[0.07] text-emerald-100/90",
  } as const;
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={`flex flex-col gap-3 rounded-lg border px-4 py-3 font-body text-sm sm:flex-row sm:items-center sm:justify-between ${tones[tone]} ${className}`}
    >
      <div className="min-w-0">
        {title && <p className="font-medium text-white">{title}</p>}
        {children && <div className={title ? "mt-0.5" : ""}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
