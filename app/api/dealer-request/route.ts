import { NextRequest } from "next/server";
import { MULTI_UNIT_REQUESTS, VEHICLE_REQUESTS, dealerCategory, dealerPayload, dealerRequestSchema } from "@/lib/validations/dealer";
import { acquisitionTeamEmail, dealerClientEmail, type DetailRow } from "@/lib/email/templates";
import { categoryLabel } from "@/lib/inquiries/categories";
import { DEALER_REQUEST_LABELS, mileageLabel, provinceName, vehicleTitle } from "@/lib/inquiries/labels";
import { submitInquiry } from "@/lib/inquiries/submit";

export const dynamic = "force-dynamic";

// Dealerships asking for a wholesale number, offering aged units or setting
// up an ongoing buying relationship.
export async function POST(request: NextRequest) {
  return submitInquiry(request, {
    schema: dealerRequestSchema,
    label: "Dealer request",
    prepare: (data) => {
      const category = dealerCategory(data.request);
      const requestLabel = DEALER_REQUEST_LABELS[data.request];
      const hasVehicle = VEHICLE_REQUESTS.has(data.request) && Boolean(data.make || data.model);
      const vehicle = hasVehicle ? vehicleTitle(data) : null;
      const requestRows: DetailRow[] = [
        ["Request", requestLabel],
        ["Vehicle", vehicle],
        ["Mileage", hasVehicle ? mileageLabel(data.mileage, data.mileageUnit) : undefined],
        ["VIN", hasVehicle ? data.vin : undefined],
        ["Units", MULTI_UNIT_REQUESTS.has(data.request) ? data.unitCount : undefined],
      ];
      const dealerRows: DetailRow[] = [
        ["Dealership", data.dealershipName],
        ["Location", [data.location, provinceName(data.province)].filter(Boolean).join(", ")],
        ["Contact", [data.name, data.position].filter(Boolean).join(", ")],
        ["Email", data.email, `mailto:${data.email}`],
        ["Phone", data.phone, `tel:${data.phone.replace(/[^\d+]/g, "")}`],
      ];

      return {
        category,
        lead: { name: data.name, email: data.email, phone: data.phone, province: data.province },
        payload: dealerPayload(data),
        uploadId: data.uploadId || null,
        emails: ({ reference, leadId, photoCount }) => [
          dealerClientEmail({
            name: data.name,
            email: data.email,
            reference,
            dealership: data.dealershipName,
            requestLabel,
            rows: [...requestRows, ["Photos", photoCount ? `${photoCount} attached` : null]],
          }),
          acquisitionTeamEmail({
            categoryLabel: categoryLabel(category),
            title: vehicle ? `${data.dealershipName}: ${requestLabel.toLowerCase()}, ${vehicle}` : `${data.dealershipName}: ${requestLabel.toLowerCase()}`,
            name: data.name,
            email: data.email,
            phone: data.phone,
            reference,
            leadId,
            photoCount,
            sections: [
              { label: "Request", rows: requestRows },
              { label: "Dealership", rows: dealerRows },
            ],
            note: { label: "Details", text: data.details },
          }),
        ],
      };
    },
  });
}
