import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { AiError } from "@/lib/ai/errors";
import { parseAutofillMode, runVehicleAutofill } from "@/lib/ai/vehicle-autofill";

export const dynamic = "force-dynamic";
// Quick fill takes seconds; verified mode (web search + extraction) can take much longer.
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { vehicleName?: unknown; refresh?: unknown; mode?: unknown } | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body", code: "invalid_input" }, { status: 400 });
  }

  const mode = parseAutofillMode(body.mode);
  if (!mode) {
    return NextResponse.json({ error: "Unknown autofill mode", code: "invalid_input" }, { status: 400 });
  }

  try {
    const result = await runVehicleAutofill({
      vehicleName: body.vehicleName,
      userId: user.id,
      refresh: body.refresh === true,
      mode,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const aiError = err instanceof AiError ? err : new AiError("unknown", "Something went wrong during autofill.");
    if (!(err instanceof AiError)) console.error("Vehicle autofill failed:", err);
    return NextResponse.json({ error: aiError.message, code: aiError.code }, { status: aiError.status });
  }
}
