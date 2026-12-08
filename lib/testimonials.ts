import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { Testimonial } from "@/types/testimonial";

export const TESTIMONIALS_CACHE_TAG = "testimonials";

interface TestimonialRow {
  id: string;
  name: string;
  quote: string;
  location: string | null;
}

const fetchFeaturedTestimonials = unstable_cache(
  async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("testimonials")
      .select("id, name, quote, location")
      .eq("featured", true)
      .order("created_at", { ascending: false })
      .limit(6);

    if (error) throw error;
    return (data ?? []) as TestimonialRow[];
  },
  ["testimonials-featured"],
  { tags: [TESTIMONIALS_CACHE_TAG], revalidate: 600 },
);

export async function getFeaturedTestimonials(): Promise<Testimonial[]> {
  try {
    const rows = await fetchFeaturedTestimonials();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      quote: row.quote,
      location: row.location,
    }));
  } catch (err) {
    console.error("getFeaturedTestimonials failed:", err);
    return [];
  }
}
