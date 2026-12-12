import { NextRequest } from "next/server";
import { sellCategory, sellPayload, sellRequestSchema } from "@/lib/validations/sell";
import { acquisitionTeamEmail, sellerClientEmail, type DetailRow } from "@/lib/email/templates";
import { categoryLabel } from "@/lib/inquiries/categories";
import {
  CIRCUMSTANCE_LABELS,
  CONDITION_LABELS,
  CONTACT_METHOD_LABELS,
  mileageLabel,
  provinceName,
  vehicleTitle,
} from "@/lib/inquiries/labels";
import { submitInquiry } from "@/lib/inquiries/submit";

export const dynamic = "force-dynamic";

// Private owners offering us their vehicle (outright, or instead of a
// dealership trade-in).
export async function POST(request: NextRequest) {
  return submitInquiry(request, {
    schema: sellRequestSchema,
    label: "Sell request",
    prepare: (data) => {
      const category = sellCategory(data.circumstance);
      const vehicle = vehicleTitle(data);
      const vehicleRows: DetailRow[] = [
        ["Vehicle", vehicle],
        ["Mileage", mileageLabel(data.mileage, data.mileageUnit)],
        ["Condition", data.condition ? CONDITION_LABELS[data.condition] : undefined],
        ["VIN", data.vin],
        ["Location", [data.location, provinceName(data.province)].filter(Boolean).join(", ")],
      ];
      const offerRows: DetailRow[] =
        data.circumstance === "dealer_offer"
          ? [
              ["Dealership offer", data.offerAmount],
              ["Dealership", data.dealershipName],
              ["Dealership province", data.dealershipProvince ? provinceName(data.dealershipProvince) : undefined],
              ["About the deal", data.dealDetails],
            ]
          : [];
      const contactRows: DetailRow[] = [
        ["Name", data.name],
        ["Email", data.email, `mailto:${data.email}`],
        ["Phone", data.phone, data.phone ? `tel:${data.phone.replace(/[^\d+]/g, "")}` : undefined],
        ["Prefers", CONTACT_METHOD_LABELS[data.preferredContact]],
      ];

      return {
        category,
        lead: { name: data.name, email: data.email, phone: data.phone, province: data.province },
        payload: sellPayload(data),
        uploadId: data.uploadId || null,
        emails: ({ reference, leadId, photoCount }) => [
          sellerClientEmail({
            name: data.name,
            email: data.email,
            reference,
            vehicle,
            photoCount,
            rows: [...vehicleRows, ["Situation", CIRCUMSTANCE_LABELS[data.circumstance]]],
          }),
          acquisitionTeamEmail({
            categoryLabel: categoryLabel(category),
            title: `${data.name} wants to sell a ${vehicle}`,
            name: data.name,
            email: data.email,
            phone: data.phone,
            reference,
            leadId,
            photoCount,
            sections: [
              { label: "The vehicle", rows: vehicleRows },
              { label: "Situation", rows: [["Situation", CIRCUMSTANCE_LABELS[data.circumstance]], ...offerRows] },
              { label: "Seller", rows: contactRows },
            ],
            note: { label: "Notes", text: data.notes },
          }),
        ],
      };
    },
  });
}
