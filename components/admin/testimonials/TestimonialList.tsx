"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Menu from "@/components/admin/ui/Menu";
import { Badge, focusRing } from "@/components/admin/ui/ui";
import { EditIcon, EyeIcon, EyeOffIcon, MoreIcon, TrashIcon } from "@/components/admin/ui/icons";
import { requestJson, useConfirm, useToast } from "@/components/admin/ui/feedback";
import { formatRelativeTime } from "@/lib/format";
import type { AdminTestimonial } from "@/types/testimonial";

export default function TestimonialList({ testimonials: initial }: { testimonials: AdminTestimonial[] }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState(initial);
  useEffect(() => setItems(initial), [initial]);

  const toggle = async (t: AdminTestimonial) => {
    const featured = !t.featured;
    setItems((prev) => prev.map((i) => (i.id === t.id ? { ...i, featured } : i)));
    try {
      await requestJson(`/api/admin/testimonials/${t.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ featured }),
      });
      toast({ tone: "success", title: featured ? "Shown on the website" : "Hidden from the website", description: t.name });
      router.refresh();
    } catch (err) {
      setItems((prev) => prev.map((i) => (i.id === t.id ? { ...i, featured: t.featured } : i)));
      toast({ tone: "error", title: "Change not saved", description: err instanceof Error ? err.message : undefined });
    }
  };

  const remove = async (t: AdminTestimonial) => {
    const ok = await confirm({
      title: "Delete this testimonial?",
      description: `${t.name}'s testimonial will be permanently removed.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await requestJson(`/api/admin/testimonials/${t.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((i) => i.id !== t.id));
      toast({ tone: "success", title: "Testimonial deleted" });
      router.refresh();
    } catch (err) {
      toast({ tone: "error", title: "Couldn't delete", description: err instanceof Error ? err.message : undefined });
    }
  };

  return (
    <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08]">
      {items.map((t) => (
        <li key={t.id} className="relative flex items-start gap-3 bg-white/[0.015] p-4 pr-2 transition-colors hover:bg-white/[0.03]">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Link
                href={`/admin/testimonials/${t.id}/edit`}
                className={`rounded font-body text-[15px] font-medium text-white after:absolute after:inset-0 after:content-[''] ${focusRing}`}
              >
                {t.name}
              </Link>
              {t.location && <span className="font-body text-[13px] text-white/50">{t.location}</span>}
              <Badge tone={t.featured ? "success" : "neutral"} dot>
                {t.featured ? "On website" : "Hidden"}
              </Badge>
            </div>
            <p className="mt-1.5 line-clamp-2 max-w-3xl font-body text-sm text-white/70">“{t.quote}”</p>
            <p className="mt-1.5 font-body text-xs text-white/55">Added {formatRelativeTime(t.createdAt)}</p>
          </div>
          <div className="relative z-10">
            <Menu
              label={`Actions for ${t.name}'s testimonial`}
              trigger={<MoreIcon className="h-5 w-5" />}
              triggerClassName="flex h-10 w-10 items-center justify-center rounded-md text-white/55 hover:bg-white/[0.07] hover:text-white"
              items={[
                { label: "Edit", icon: <EditIcon />, href: `/admin/testimonials/${t.id}/edit` },
                t.featured
                  ? { label: "Hide from website", icon: <EyeOffIcon />, onSelect: () => void toggle(t) }
                  : { label: "Show on website", icon: <EyeIcon />, onSelect: () => void toggle(t) },
                { label: "Delete…", icon: <TrashIcon />, tone: "danger", separated: true, onSelect: () => void remove(t) },
              ]}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
