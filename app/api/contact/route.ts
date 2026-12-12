import { NextRequest } from "next/server";
import { contactSchema, SUBJECT_OPTIONS } from "@/lib/validations/contact";
import { contactClientEmail, contactTeamEmail } from "@/lib/email/templates";
import { submitInquiry } from "@/lib/inquiries/submit";

export const dynamic = "force-dynamic";

function subjectLabel(value: string): string {
  return SUBJECT_OPTIONS.find((opt) => opt.value === value)?.label ?? value;
}

export async function POST(request: NextRequest) {
  return submitInquiry(request, {
    schema: contactSchema,
    label: "Contact message",
    prepare: (data) => {
      const payload: Record<string, unknown> = { ...data };
      delete payload.hpField;
      const { name, email, phone, subject, message } = data;
      const subjectText = subjectLabel(subject);
      return {
        category: "contact",
        lead: { name, email, phone },
        payload: { ...payload, subject: subjectText },
        emails: ({ reference }) => [
          contactClientEmail({ name, email, subject: subjectText, message }),
          contactTeamEmail({ name, email, subject: subjectText, message, reference }),
        ],
      };
    },
  });
}
