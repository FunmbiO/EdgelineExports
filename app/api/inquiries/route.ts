import { NextRequest, NextResponse } from "next/server";
import { inquirySchema } from "@/lib/validations/inquiry";
import { emailVehicleImage } from "@/lib/email/vehicle-image";
import { getVehicleTitle } from "@/lib/vehicle-specs";
import { inquiryClientEmail, inquiryTeamEmail } from "@/lib/email/templates";
import { formatPrice } from "@/lib/format";
import { submitInquiry } from "@/lib/inquiries/submit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return submitInquiry(request, {
    schema: inquirySchema,
    label: "Vehicle inquiry",
    prepare: async ({ name, email, phone, notes, vehicleSlug }, supabase) => {
      const { data: vehicle, error } = await supabase
        .from("vehicles")
        .select("year, make, model, trim, price, images")
        .eq("slug", vehicleSlug)
        .maybeSingle();
      if (error || !vehicle) return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });

      const vehicleLabel = getVehicleTitle(vehicle);
      const vehiclePrice = Number(vehicle.price) > 0 ? formatPrice(Number(vehicle.price)) : "Price on request";
      const vehicleImage = emailVehicleImage(vehicle.images);
      const vehicleFields = { vehicleLabel, vehiclePrice, vehicleSlug, vehicleImage };

      return {
        category: "inquiry",
        lead: { name, email, phone },
        payload: {
          name, email, phone, notes, vehicleSlug,
          vehicleMake: vehicle.make, vehicleModel: vehicle.model, vehicleYear: vehicle.year, vehiclePrice,
        },
        emails: ({ reference, leadId }) => [
          inquiryClientEmail({ name, email, phone, notes, reference, ...vehicleFields }),
          inquiryTeamEmail({ name, email, phone, notes, reference, leadId, ...vehicleFields }),
        ],
      };
    },
  });
}
