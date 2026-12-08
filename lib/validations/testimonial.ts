import { z } from "zod";

export const testimonialInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  quote: z.string().trim().min(1, "Quote is required").max(1000),
  // null clears a saved location on update.
  location: z.string().trim().max(80).nullable().optional(),
  featured: z.boolean().optional(),
});

export type TestimonialInput = z.infer<typeof testimonialInputSchema>;
