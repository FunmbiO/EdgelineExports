import type { Metadata } from "next";
import { getAdminTestimonials } from "@/lib/admin-testimonials";
import TestimonialList from "@/components/admin/testimonials/TestimonialList";
import { EmptyState, LinkButton, Notice, PageHeader } from "@/components/admin/ui/ui";
import { PlusIcon, QuoteIcon } from "@/components/admin/ui/icons";
import type { AdminTestimonial } from "@/types/testimonial";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Testimonials" };

export default async function AdminTestimonialsPage() {
  let testimonials: AdminTestimonial[] = [];
  let failed = false;
  try {
    testimonials = await getAdminTestimonials();
  } catch (err) {
    console.error("Failed to load admin testimonial list:", err);
    failed = true;
  }
  const shown = testimonials.filter((t) => t.featured).length;

  return (
    <>
      <PageHeader
        title="Testimonials"
        description={failed ? undefined : `${shown} shown on the website · ${testimonials.length - shown} hidden`}
        actions={
          <LinkButton href="/admin/testimonials/new" variant="primary">
            <PlusIcon className="h-4 w-4" /> Add testimonial
          </LinkButton>
        }
      />
      {failed ? (
        <Notice tone="danger" title="Couldn't load testimonials">
          The database didn&apos;t respond. Refresh the page to try again.
        </Notice>
      ) : testimonials.length === 0 ? (
        <EmptyState
          icon={<QuoteIcon className="h-8 w-8" />}
          title="No testimonials yet"
          description="Add what happy clients said — shown ones appear on the homepage and About page."
          action={
            <LinkButton href="/admin/testimonials/new" variant="primary">
              <PlusIcon className="h-4 w-4" /> Add testimonial
            </LinkButton>
          }
        />
      ) : (
        <TestimonialList testimonials={testimonials} />
      )}
    </>
  );
}
