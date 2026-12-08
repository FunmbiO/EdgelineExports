import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AdminTestimonial } from "@/types/testimonial";

interface TestimonialRow {
  id: string;
  name: string;
  quote: string;
  location: string | null;
  featured: boolean;
  created_at: string;
}

function mapRow(row: TestimonialRow): AdminTestimonial {
  return { id: row.id, name: row.name, quote: row.quote, location: row.location, featured: row.featured, createdAt: row.created_at };
}

/** Throws on database errors so pages can show "couldn't load" instead of an empty list. */
export async function getAdminTestimonials(): Promise<AdminTestimonial[]> {
  const { data, error } = await createAdminClient().from("testimonials").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return ((data as TestimonialRow[] | null) ?? []).map(mapRow);
}

export async function getAdminTestimonialById(id: string): Promise<AdminTestimonial | null> {
  const { data, error } = await createAdminClient().from("testimonials").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? mapRow(data as TestimonialRow) : null;
}
