import { NextRequest, NextResponse } from "next/server";
import { reportRequestSchema } from "@/lib/validations/report";
import { emailVehicleImage } from "@/lib/email/vehicle-image";
import { getVehicleTitle } from "@/lib/vehicle-specs";
import { reportRequestClientEmail, reportRequestTeamEmail } from "@/lib/email/templates";
import { formatPrice } from "@/lib/format";
import { submitInquiry } from "@/lib/inquiries/submit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return submitInquiry(request, {
    schema: reportRequestSchema,
    label: "Report request",
    prepare: async ({ name, email, phone, vehicleSlug }, supabase) => {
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
        category: "report",
        lead: { name, email, phone },
        payload: {
          name, email, phone, vehicleSlug,
          vehicleMake: vehicle.make, vehicleModel: vehicle.model, vehicleYear: vehicle.year, vehiclePrice,
        },
        emails: ({ reference, leadId }) => [
          reportRequestClientEmail({ name, email, phone, reference, ...vehicleFields }),
          reportRequestTeamEmail({ name, email, phone, reference, leadId, ...vehicleFields }),
        ],
      };
    },
  });
}
