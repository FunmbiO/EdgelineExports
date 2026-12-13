import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAiProvider } from "@/lib/ai";
import { AiError } from "@/lib/ai/errors";
import { CAPTION_JSON_SCHEMA, CAPTION_SYSTEM, validateAiCaption } from "@/lib/ai/caption";
import { budgetReachedMessage, checkMonthlyBudget, isWithinAiLimit, logAiRequest } from "@/lib/ai/usage";
import { mapVehicleRow, type VehicleRow } from "@/lib/vehicles";
import { formatMileageBoth, formatPriceBoth } from "@/lib/format";
import { getUsdPerCad } from "@/lib/fx";
import { getVehicleTitle, hasPublicPrice } from "@/lib/vehicle-specs";
import { INSTAGRAM_CAPTION_LIMIT } from "@/lib/social/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  vehicleId: z.string().uuid(),
  postType: z.enum(["for-sale", "sold"]),
  draft: z.string().min(10).max(INSTAGRAM_CAPTION_LIMIT),
  showPrice: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request.", code: "invalid_input" }, { status: 400 });
  }
  const { vehicleId, postType, draft, showPrice } = parsed.data;
  const started = Date.now();
  let model: string | undefined;

  try {
    const provider = getAiProvider();
    model = provider.model;

    // Facts come from the database, not the browser.
    const supabase = createAdminClient();
    const { data, error } = await supabase.from("vehicles").select("*").eq("id", vehicleId).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
    const vehicle = mapVehicleRow(data as VehicleRow);

    if (!(await isWithinAiLimit(user.id, "caption"))) {
      await logAiRequest({ userId: user.id, kind: "caption", status: "rate_limited", model });
      throw new AiError("rate_limited", "You've reached the AI caption limit for now. Try again later.");
    }

    const budget = await checkMonthlyBudget();
    if (!budget.ok) {
      await logAiRequest({ userId: user.id, kind: "caption", status: "rate_limited", model });
      throw new AiError("budget_reached", budgetReachedMessage(budget));
    }

    const usdPerCad = await getUsdPerCad();
    const facts = [
      `Vehicle: ${getVehicleTitle(vehicle)}`,
      `Post type: ${postType === "sold" ? "SOLD" : "FOR SALE"}`,
      vehicle.mileage > 0 ? `Mileage: ${formatMileageBoth(vehicle.mileage)}` : null,
      vehicle.color ? `Exterior colour: ${vehicle.color}` : null,
      showPrice && hasPublicPrice(vehicle) && postType !== "sold" ? `Price: ${formatPriceBoth(vehicle.price, usdPerCad)}` : null,
      ...Object.entries(vehicle.specs)
        .filter(([key, value]) => value && !["condition", "location"].includes(key))
        .map(([key, value]) => `${key}: ${value}`),
      vehicle.description ? `Listing description: ${vehicle.description}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const { data: output, usage } = await provider.generateJson({
      system: CAPTION_SYSTEM,
      prompt: `Listing facts:\n${facts}\n\nDraft caption:\n${draft}`,
      schema: CAPTION_JSON_SCHEMA,
      maxTokens: 3000,
    });

    const caption = (output as { caption?: unknown })?.caption;
    if (typeof caption !== "string") {
      throw new AiError("invalid_response", "The AI returned data in an unexpected format.");
    }

    const check = validateAiCaption(caption, { facts: `${facts}\n${draft}`, postType });
    if (!check.ok) throw new AiError("invalid_response", check.reason);

    await logAiRequest({ userId: user.id, kind: "caption", status: "success", model, usage, durationMs: Date.now() - started });
    return NextResponse.json({ ok: true, caption: check.caption });
  } catch (err) {
    const aiError = err instanceof AiError ? err : new AiError("unknown", "Couldn't refine the caption.");
    if (!(err instanceof AiError)) console.error("Caption refinement failed:", err);
    if (aiError.code !== "not_configured" && aiError.code !== "rate_limited" && aiError.code !== "budget_reached") {
      await logAiRequest({ userId: user.id, kind: "caption", status: "error", model, durationMs: Date.now() - started, errorCode: aiError.code });
    }
    return NextResponse.json({ error: aiError.message, code: aiError.code }, { status: aiError.status });
  }
}
