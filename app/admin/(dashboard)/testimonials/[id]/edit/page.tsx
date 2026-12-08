import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminTestimonialById } from "@/lib/admin-testimonials";
import TestimonialForm from "@/components/admin/TestimonialForm";
import { PageHeader } from "@/components/admin/ui/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit testimonial" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditTestimonialPage({ params }: { params: { id: string } }) {
  const testimonial = UUID_PATTERN.test(params.id) ? await getAdminTestimonialById(params.id) : null;
  if (!testimonial) notFound();

  return (
    <>
      <PageHeader back={{ href: "/admin/testimonials", label: "Testimonials" }} title="Edit testimonial" description={testimonial.name} />
      <TestimonialForm testimonial={testimonial} />
    </>
  );
}
