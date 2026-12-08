import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapVehicleRow, type VehicleRow } from "@/lib/vehicles";
import { getVehicleTitle } from "@/lib/vehicle-specs";
import InventoryList, { type InventoryRow } from "@/components/admin/inventory/InventoryList";
import { LinkButton, Notice, PageHeader } from "@/components/admin/ui/ui";
import { PlusIcon } from "@/components/admin/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inventory" };

async function getInventoryRows(): Promise<{ rows: InventoryRow[]; failed: boolean }> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.from("vehicles").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    const rows = ((data as VehicleRow[] | null) ?? []).map((row) => {
      const v = mapVehicleRow(row);
      return {
        id: v.id,
        slug: v.slug,
        title: getVehicleTitle(v),
        status: v.status,
        price: v.price,
        mileage: v.mileage,
        color: v.color,
        year: v.year,
        coverUrl: v.images[0]?.url ?? null,
        photoCount: v.images.length,
        hasDescription: Boolean(v.description?.trim()),
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
      } satisfies InventoryRow;
    });
    return { rows, failed: false };
  } catch (err) {
    console.error("Failed to load admin vehicle list:", err);
    return { rows: [], failed: true };
  }
}

export default async function AdminInventoryPage() {
  const { rows, failed } = await getInventoryRows();

  return (
    <>
      <PageHeader
        title="Inventory"
        description={failed ? undefined : `${rows.length} ${rows.length === 1 ? "vehicle" : "vehicles"}`}
        actions={
          <LinkButton href="/admin/inventory/new" variant="primary">
            <PlusIcon className="h-4 w-4" />
            Add vehicle
          </LinkButton>
        }
      />
      {failed ? (
        <Notice tone="danger" title="Couldn't load inventory">
          The database didn&apos;t respond. Refresh the page to try again — nothing has been changed.
        </Notice>
      ) : (
        <InventoryList rows={rows} />
      )}
    </>
  );
}
