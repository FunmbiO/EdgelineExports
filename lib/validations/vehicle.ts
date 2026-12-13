import { z } from "zod";
import { VIN_ERROR, isValidVin } from "@/lib/vin";

export const vehicleStatusEnum = z.enum(["draft", "available", "reserved", "sold"]);

export const vehicleImageSchema = z.object({
  url: z.string().url(),
  thumbUrl: z.string().url().optional(),
  alt: z.string().optional(),
  sortOrder: z.number().optional(),
});

const MAX_SPEC_VALUE = 200;

export const vehicleInputSchema = z.object({
  make: z.string().trim().min(1, "Make is required").max(60),
  model: z.string().trim().min(1, "Model is required").max(80),
  // null clears a previously saved trim on update.
  trim: z.string().trim().max(80).nullable().optional(),
  year: z.coerce.number().int().min(1900).max(2100),
  price: z.coerce.number().nonnegative(),
  mileage: z.coerce.number().int().nonnegative(),
  // null clears a saved value on update (undefined leaves it untouched).
  color: z.string().trim().max(80).nullable().optional(),
  status: vehicleStatusEnum,
  badge: z.string().max(40).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  specs: z
    .record(z.string().max(40), z.string().trim().max(MAX_SPEC_VALUE).optional())
    .superRefine((specs, ctx) => {
      if (!isValidVin(specs.vin)) ctx.addIssue({ code: "custom", path: ["vin"], message: VIN_ERROR });
    })
    .optional(),
  images: z.array(vehicleImageSchema).max(40).optional(),
});

export type VehicleInput = z.infer<typeof vehicleInputSchema>;
