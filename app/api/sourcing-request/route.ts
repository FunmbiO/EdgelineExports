import { NextRequest } from "next/server";
import { sourcingRequestSchema } from "@/lib/validations/sourcing";
import { sourcingClientEmail, sourcingTeamEmail } from "@/lib/email/templates";
import { submitInquiry } from "@/lib/inquiries/submit";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return submitInquiry(request, {
    schema: sourcingRequestSchema,
    label: "Sourcing request",
    prepare: (data) => {
      const payload = { ...data };
      delete payload.hpField;
      const { name, email, phone } = data;
      return {
        category: "sourcing",
        lead: { name, email, phone },
        payload,
        emails: ({ reference, leadId }) => [
          sourcingClientEmail({ name, email, reference }),
          sourcingTeamEmail({ ...payload, reference, leadId }),
        ],
      };
    },
  });
}
