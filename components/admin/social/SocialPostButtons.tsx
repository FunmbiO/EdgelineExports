"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { SocialVehicle } from "@/components/admin/social/PostGenerator";
import type { PostType } from "@/lib/social/types";

const PostGenerator = dynamic(() => import("@/components/admin/social/PostGenerator"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-edgeline-black/90" role="status">
      <p className="font-condensed text-xs uppercase tracking-wider text-edgeline-white/60">Opening post studio…</p>
    </div>
  ),
});

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function SocialPostButtons({ vehicle, aiEnabled }: { vehicle: SocialVehicle; aiEnabled: boolean }) {
  const [open, setOpen] = useState<PostType | null>(null);

  const buttonBase =
    "inline-flex items-center justify-center gap-2 px-4 py-2.5 font-condensed text-xs uppercase tracking-wider transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edgeline-red";

  return (
    <>
      <div className="flex flex-wrap gap-2" aria-label="Social media posts">
        <button
          type="button"
          onClick={() => setOpen("for-sale")}
          className={`${buttonBase} bg-edgeline-red text-edgeline-white hover:bg-edgeline-red-dark`}
        >
          <InstagramIcon />
          Generate For Sale Post
        </button>
        <button
          type="button"
          onClick={() => setOpen("sold")}
          className={`${buttonBase} border border-edgeline-white/30 text-edgeline-white hover:border-edgeline-red hover:text-edgeline-red`}
        >
          <InstagramIcon />
          Generate Sold Post
        </button>
      </div>
      {open && <PostGenerator vehicle={vehicle} postType={open} aiEnabled={aiEnabled} onClose={() => setOpen(null)} />}
    </>
  );
}
