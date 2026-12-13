"use client";

import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Menu from "@/components/admin/ui/Menu";
import { buttonClass } from "@/components/admin/ui/ui";
import { ChevronDownIcon, ExternalIcon, InstagramIcon, MoreIcon, TrashIcon } from "@/components/admin/ui/icons";
import { useVehicleActions } from "@/components/admin/inventory/useVehicleActions";
import type { SocialVehicle } from "@/components/admin/social/PostGenerator";
import type { PostType } from "@/lib/social/types";

const PostGenerator = dynamic(() => import("@/components/admin/social/PostGenerator"), {
  ssr: false,
  loading: () => (
    <div className="admin-shell fixed inset-0 z-[60] flex items-center justify-center bg-black/90" role="status">
      <p className="font-body text-sm text-white/70">Preparing your post…</p>
    </div>
  ),
});

export default function VehicleHeaderActions({
  vehicle,
  usdPerCad,
  title,
  aiEnabled,
}: {
  vehicle: SocialVehicle;
  usdPerCad?: number;
  title: string;
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { remove } = useVehicleActions();
  const requested = params.get("post");
  const [post, setPost] = useState<PostType | null>(requested === "sold" || requested === "for-sale" ? requested : null);

  const close = () => {
    setPost(null);
    if (requested) router.replace(pathname, { scroll: false });
  };

  const sold = vehicle.status === "sold";
  const postItems = [
    { label: "For sale post", icon: <InstagramIcon />, onSelect: () => setPost("for-sale" as const) },
    { label: "Sold post", icon: <InstagramIcon />, onSelect: () => setPost("sold" as const) },
  ];

  return (
    <>
      {vehicle.status !== "draft" && (
        <a href={`/inventory/${vehicle.slug}`} target="_blank" rel="noopener" className={buttonClass("ghost", "md")}>
          <ExternalIcon className="h-4 w-4" />
          <span className="hidden sm:inline">View listing</span>
          <span className="sm:hidden">View</span>
        </a>
      )}
      <Menu
        label="Create Instagram post"
        align="end"
        items={sold ? [...postItems].reverse() : postItems}
        trigger={
          <>
            <InstagramIcon className="h-4 w-4" />
            Create post
            <ChevronDownIcon className="h-4 w-4 opacity-60" />
          </>
        }
        triggerClassName={buttonClass("secondary", "md")}
      />
      <Menu
        label="More actions"
        items={[
          {
            label: "Delete vehicle…",
            icon: <TrashIcon />,
            tone: "danger",
            onSelect: () => void remove({ id: vehicle.id, title }, () => router.replace("/admin/inventory")),
          },
        ]}
        trigger={<MoreIcon className="h-5 w-5" />}
        triggerClassName={buttonClass("ghost", "icon")}
      />
      {post && <PostGenerator vehicle={vehicle} postType={post} aiEnabled={aiEnabled} usdPerCad={usdPerCad} onClose={close} />}
    </>
  );
}
