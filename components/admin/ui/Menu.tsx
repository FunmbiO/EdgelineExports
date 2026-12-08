"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { focusRing } from "@/components/admin/ui/ui";

export interface MenuItem {
  label: string;
  icon?: React.ReactNode;
  onSelect?: () => void;
  href?: string;
  external?: boolean;
  tone?: "default" | "danger";
  disabled?: boolean;
  /** Draws a divider above this item. */
  separated?: boolean;
}

/**
 * Accessible action menu. The list is portalled to <body> and positioned
 * against the trigger, so it is never clipped by a table, card or scroll
 * container, and it flips upwards when there isn't room below.
 */
export default function Menu({
  label,
  items,
  trigger,
  triggerClassName,
  align = "end",
}: {
  label: string;
  items: MenuItem[];
  trigger: React.ReactNode;
  triggerClassName: string;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; placement: "below" | "above" } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const list = listRef.current;
    if (!trigger || !list) return;
    const r = trigger.getBoundingClientRect();
    const w = list.offsetWidth;
    const h = list.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const below = r.bottom + 6 + h <= vh - 8 || r.top < h + 14;
    const left = Math.min(Math.max(8, align === "end" ? r.right - w : r.left), vw - w - 8);
    setPos({ top: below ? r.bottom + 6 : r.top - h - 6, left, placement: below ? "below" : "above" });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const first = listRef.current?.querySelector<HTMLElement>("[role=menuitem]:not([aria-disabled=true])");
    first?.focus();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!listRef.current?.contains(target) && !triggerRef.current?.contains(target)) close(false);
    };
    const onReflow = () => place();
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("resize", onReflow);
      window.removeEventListener("scroll", onReflow, true);
    };
  }, [open, close, place]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const entries = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not([aria-disabled=true])") ?? []);
    const index = entries.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      entries[(index + 1) % entries.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      entries[(index - 1 + entries.length) % entries.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      entries[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      entries[entries.length - 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  const itemClass = (item: MenuItem) =>
    `flex min-h-[44px] w-full items-center gap-3 rounded-md px-3 text-left font-body text-sm outline-none transition-colors sm:min-h-[38px] ${
      item.disabled
        ? "cursor-not-allowed text-white/30"
        : item.tone === "danger"
          ? "text-red-300 hover:bg-red-500/10 focus:bg-red-500/10"
          : "text-white/85 hover:bg-white/[0.07] focus:bg-white/[0.07]"
    }`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`${triggerClassName} ${focusRing}`}
      >
        {trigger}
      </button>
      {open &&
        createPortal(
          <div
            ref={listRef}
            id={id}
            role="menu"
            aria-label={label}
            onKeyDown={onKeyDown}
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
            className="admin-shell fixed z-[80] min-w-[220px] max-w-[calc(100vw-16px)] rounded-lg border border-white/12 bg-[#151515] p-1 shadow-xl shadow-black/50"
          >
            {items.map((item) => (
              <div key={item.label}>
                {item.separated && <div className="my-1 h-px bg-white/[0.08]" role="separator" />}
                {item.href && !item.disabled ? (
                  <Link
                    role="menuitem"
                    tabIndex={-1}
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener" : undefined}
                    onClick={() => close(false)}
                    className={itemClass(item)}
                  >
                    {item.icon && <span className="text-white/50">{item.icon}</span>}
                    {item.label}
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={item.disabled || undefined}
                    onClick={() => {
                      if (item.disabled) return;
                      close(false);
                      item.onSelect?.();
                    }}
                    className={itemClass(item)}
                  >
                    {item.icon && <span className={item.tone === "danger" ? "" : "text-white/50"}>{item.icon}</span>}
                    {item.label}
                  </button>
                )}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
