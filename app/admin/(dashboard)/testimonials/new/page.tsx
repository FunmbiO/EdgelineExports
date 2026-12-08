import type { Metadata } from "next";
import TestimonialForm from "@/components/admin/TestimonialForm";
import { PageHeader } from "@/components/admin/ui/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Add testimonial" };

export default function NewTestimonialPage() {
  return (
    <>
      <PageHeader back={{ href: "/admin/testimonials", label: "Testimonials" }} title="Add testimonial" />
      <TestimonialForm />
    </>
  );
}
