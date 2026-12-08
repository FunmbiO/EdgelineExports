"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Menu, { type MenuItem } from "@/components/admin/ui/Menu";
import { EmptyState, LinkButton, VehicleStatusBadge, focusRing, inputClass, selectClass, VEHICLE_STATUS_META } from "@/components/admin/ui/ui";
import {
  CarIcon,
  EditIcon,
  ExternalIcon,
  ImageIcon,
  InstagramIcon,
  MoreIcon,
  PlusIcon,
  SearchIcon,
  TagIcon,
  TrashIcon,
  XIcon,
} from "@/components/admin/ui/icons";
import { statusActions, useVehicleActions } from "@/components/admin/inventory/useVehicleActions";
import { formatMileage, formatPrice, formatRelativeTime } from "@/lib/format";
import type { VehicleStatus } from "@/types/vehicle";

export interface InventoryRow {
  id: string;
  slug: string;
  title: string;
  status: VehicleStatus;
  price: number;
  mileage: number;
  color: string | null;
  year: number;
  coverUrl: string | null;
  photoCount: number;
  hasDescription: boolean;
  createdAt: string;
  updatedAt: string;
}

const FILTERS: { value: "all" | VehicleStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "available", label: "Available" },
  { value: "reserved", label: "Reserved" },
  { value: "sold", label: "Sold" },
  { value: "draft", label: "Drafts" },
];

const SORTS = {
  newest: { label: "Newest", compare: (a: InventoryRow, b: InventoryRow) => b.createdAt.localeCompare(a.createdAt) },
  updated: { label: "Recently updated", compare: (a: InventoryRow, b: InventoryRow) => b.updatedAt.localeCompare(a.updatedAt) },
  "price-desc": { label: "Price: high–low", compare: (a: InventoryRow, b: InventoryRow) => b.price - a.price },
  "price-asc": {
    label: "Price: low–high",
    // "On request" (0) sorts last rather than first.
    compare: (a: InventoryRow, b: InventoryRow) => (a.price || Infinity) - (b.price || Infinity),
  },
  year: { label: "Model year", compare: (a: InventoryRow, b: InventoryRow) => b.year - a.year },
} as const;
type SortKey = keyof typeof SORTS;

function normalise(text: string) {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function priceLabel(price: number) {
  return price > 0 ? formatPrice(price) : "On request";
}

function Thumb({ url, title, className }: { url: string | null; title: string; className: string }) {
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-md bg-white/[0.05] ${className}`}>
      {url ? (
        <Image src={url} alt="" fill sizes="96px" className="object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/25" title={`${title} has no photos`}>
          <ImageIcon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}

function Attention({ row }: { row: InventoryRow }) {
  if (row.status === "draft" || row.status === "sold") return null;
  const missing = [row.photoCount === 0 && "photos", !row.hasDescription && "description"].filter(Boolean);
  if (missing.length === 0) return null;
  return <span className="text-amber-300/90">No {missing.join(" or ")}</span>;
}

function AttentionInline({ row }: { row: InventoryRow }) {
  const node = Attention({ row });
  return node ? <> · {node}</> : null;
}

export default function InventoryList({ rows: initialRows }: { rows: InventoryRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { setStatus, remove } = useVehicleActions();

  const [rows, setRows] = useState(initialRows);
  useEffect(() => setRows(initialRows), [initialRows]);

  const [query, setQuery] = useState(params.get("q") ?? "");
  const filter = (FILTERS.some((f) => f.value === params.get("status")) ? params.get("status") : "all") as "all" | VehicleStatus;
  const sort = (params.get("sort") && params.get("sort")! in SORTS ? params.get("sort") : "newest") as SortKey;

  // Keep the view in the URL so Back from a vehicle returns to the same list.
  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "" || (key === "status" && value === "all") || (key === "sort" && value === "newest")) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  useEffect(() => {
    const id = window.setTimeout(() => {
      if ((params.get("q") ?? "") !== query.trim()) updateParams({ q: query.trim() || null });
    }, 250);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const row of rows) c[row.status] = (c[row.status] ?? 0) + 1;
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const q = normalise(query.trim());
    return rows
      .filter((row) => filter === "all" || row.status === filter)
      .filter((row) => !q || normalise(`${row.title} ${row.color ?? ""} ${row.slug}`).includes(q))
      .sort(SORTS[sort].compare);
  }, [rows, filter, query, sort]);

  const localStatus = (id: string) => (status: VehicleStatus) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));

  const menuItems = (row: InventoryRow): MenuItem[] => [
    { label: "Edit", icon: <EditIcon />, href: `/admin/inventory/${row.id}/edit` },
    { label: "Create Instagram post", icon: <InstagramIcon />, href: `/admin/inventory/${row.id}/edit?post=${row.status === "sold" ? "sold" : "for-sale"}` },
    ...(row.status !== "draft"
      ? [{ label: "View on website", icon: <ExternalIcon />, href: `/inventory/${row.slug}`, external: true }]
      : []),
    ...statusActions(row.status).map((a, i) => ({
      label: a.label,
      icon: <TagIcon />,
      separated: i === 0,
      onSelect: () => void setStatus(row, a.status, localStatus(row.id)),
    })),
    {
      label: "Delete…",
      icon: <TrashIcon />,
      tone: "danger" as const,
      separated: true,
      onSelect: () => void remove(row, () => setRows((prev) => prev.filter((r) => r.id !== row.id))),
    },
  ];

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<CarIcon className="h-8 w-8" />}
        title="No vehicles yet"
        description="Add your first car — AI autofill can fill in the factory specs from just its name."
        action={
          <LinkButton href="/admin/inventory/new" variant="primary">
            <PlusIcon className="h-4 w-4" /> Add vehicle
          </LinkButton>
        }
      />
    );
  }

  const isFiltered = filter !== "all" || query.trim() !== "";

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Filter by status">
          <div className="flex w-max gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] p-1">
            {FILTERS.map((f) => {
              const active = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateParams({ status: f.value })}
                  className={`flex min-h-[36px] items-center gap-1.5 rounded-md px-3 font-body text-sm transition-colors ${focusRing} ${
                    active ? "bg-white/[0.1] font-medium text-white" : "text-white/60 hover:text-white"
                  }`}
                >
                  {f.label}
                  <span className={`text-xs tabular-nums ${active ? "text-white/70" : "text-white/55"}`}>{counts[f.value] ?? 0}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1 lg:w-72 lg:flex-none">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <label htmlFor="inventory-search" className="sr-only">
              Search inventory
            </label>
            <input
              id="inventory-search"
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search vehicles"
              className={`${inputClass} pl-9`}
            />
          </div>
          <label htmlFor="inventory-sort" className="sr-only">
            Sort
          </label>
          <select
            id="inventory-sort"
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            className={`${selectClass} !w-auto shrink-0`}
          >
            {Object.entries(SORTS).map(([key, s]) => (
              <option key={key} value={key}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {visible.length} {visible.length === 1 ? "vehicle" : "vehicles"} shown
      </p>

      {visible.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<SearchIcon className="h-7 w-7" />}
            title="No vehicles match"
            description={query ? `Nothing matches “${query.trim()}”${filter !== "all" ? ` in ${VEHICLE_STATUS_META[filter as VehicleStatus].label.toLowerCase()}` : ""}.` : "There are no vehicles with this status."}
            action={
              isFiltered && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    updateParams({ q: null, status: null });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 font-body text-sm text-white/80 hover:bg-white/[0.06] ${focusRing}`}
                >
                  <XIcon className="h-4 w-4" /> Clear filters
                </button>
              )
            }
          />
        </div>
      ) : (
        <>
          {/* Phone & small tablet: cards */}
          <ul className="mt-4 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] md:hidden">
            {visible.map((row) => (
              <li key={row.id} className="relative flex items-center gap-3 bg-white/[0.015] p-3 pr-1">
                <Thumb url={row.coverUrl} title={row.title} className="h-14 w-[4.5rem]" />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/inventory/${row.id}/edit`}
                    className={`block truncate rounded font-body text-[15px] font-medium text-white after:absolute after:inset-0 after:content-[''] ${focusRing}`}
                  >
                    {row.title}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-[13px] text-white/60">
                    <VehicleStatusBadge status={row.status} />
                    <span className="tabular-nums">{priceLabel(row.price)}</span>
                    <Attention row={row} />
                  </div>
                </div>
                <div className="relative z-10">
                  <Menu
                    label={`Actions for ${row.title}`}
                    items={menuItems(row)}
                    trigger={<MoreIcon className="h-5 w-5" />}
                    triggerClassName="flex h-11 w-11 items-center justify-center rounded-md text-white/60 hover:bg-white/[0.06] hover:text-white"
                  />
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet landscape & desktop: table */}
          <div className="mt-4 hidden overflow-hidden rounded-xl border border-white/[0.08] md:block">
            <table className="w-full table-fixed text-left font-body text-sm">
              <thead className="border-b border-white/[0.08] bg-white/[0.02] text-[13px] text-white/50">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Vehicle</th>
                  <th scope="col" className="w-32 px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="w-32 px-4 py-3 text-right font-medium">Price</th>
                  <th scope="col" className="hidden w-28 px-4 py-3 text-right font-medium lg:table-cell">Mileage</th>
                  <th scope="col" className="hidden w-36 px-4 py-3 font-medium xl:table-cell">Updated</th>
                  <th scope="col" className="w-16 px-2 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {visible.map((row) => (
                  <tr key={row.id} className="group relative transition-colors hover:bg-white/[0.025]">
                    <td className="px-4 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Thumb url={row.coverUrl} title={row.title} className="h-11 w-16" />
                        <div className="min-w-0">
                          <Link
                            href={`/admin/inventory/${row.id}/edit`}
                            className={`block truncate rounded font-medium text-white after:absolute after:inset-0 after:content-[''] ${focusRing}`}
                          >
                            {row.title}
                          </Link>
                          <p className="mt-0.5 truncate text-[13px] text-white/50">
                            {[row.color, `${row.photoCount} ${row.photoCount === 1 ? "photo" : "photos"}`].filter(Boolean).join(" · ")}
                            <AttentionInline row={row} />
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <VehicleStatusBadge status={row.status} />
                    </td>
                    <td className={`px-4 py-3 text-right tabular-nums ${row.price > 0 ? "text-white/85" : "text-white/50"}`}>{priceLabel(row.price)}</td>
                    <td className="hidden px-4 py-3 text-right tabular-nums text-white/60 lg:table-cell">{formatMileage(row.mileage)}</td>
                    <td className="hidden px-4 py-3 text-white/50 xl:table-cell">
                      <time dateTime={row.updatedAt}>{formatRelativeTime(row.updatedAt)}</time>
                    </td>
                    <td className="relative z-10 px-2 py-3 text-right">
                      <Menu
                        label={`Actions for ${row.title}`}
                        items={menuItems(row)}
                        trigger={<MoreIcon className="h-5 w-5" />}
                        triggerClassName="inline-flex h-9 w-9 items-center justify-center rounded-md text-white/55 hover:bg-white/[0.07] hover:text-white"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
