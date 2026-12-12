import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { getLeads } from "@/lib/leads";
import { isCategory, isStatus } from "@/lib/inquiries/categories";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await requireAdminUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const status = params.get("status");
  const category = params.get("category");

  try {
    const leads = await getLeads({
      status: isStatus(status) ? status : undefined,
      category: isCategory(category) ? category : undefined,
      q: params.get("q") ?? undefined,
      archived: params.get("archived") === "1",
    });
    return NextResponse.json({ leads });
  } catch (err) {
    console.error("getLeads failed:", err);
    return NextResponse.json({ error: "Couldn't load leads. Please try again." }, { status: 500 });
  }
}
