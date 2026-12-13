import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapVehicleRow, type VehicleRow } from "@/lib/vehicles";
import VehicleForm from "@/components/admin/VehicleForm";
import VehicleHeaderActions from "@/components/admin/inventory/VehicleHeaderActions";
import { PageHeader, VehicleStatusBadge } from "@/components/admin/ui/ui";
import type { Vehicle } from "@/types/vehicle";
import { isAiConfigured } from "@/lib/ai/config";
import { getUsdPerCad } from "@/lib/fx";
import { getVehicleTitle } from "@/lib/vehicle-specs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit vehicle" };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getVehicleById(id: string): Promise<Vehicle | null> {
  if (!UUID_PATTERN.test(id)) return null;
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("vehicles").select("*").eq("id", id).maybeSingle();
  // Infrastructure errors surface through the admin error boundary (with a retry)
  // rather than masquerading as "not found".
  if (error) throw error;
  return data ? mapVehicleRow(data as VehicleRow) : null;
}

export default async function EditVehiclePage({ params }: { params: { id: string } }) {
  const vehicle = await getVehicleById(params.id);
  if (!vehicle) notFound();
  const aiEnabled = isAiConfigured();
  const usdPerCad = await getUsdPerCad();
  const title = getVehicleTitle(vehicle);

  return (
    <>
      <PageHeader
        back={{ href: "/admin/inventory", label: "Inventory" }}
        title={title}
        meta={<VehicleStatusBadge status={vehicle.status} />}
        actions={
          <VehicleHeaderActions
            title={title}
            aiEnabled={aiEnabled}
            usdPerCad={usdPerCad}
            vehicle={{
              id: vehicle.id,
              slug: vehicle.slug,
              year: vehicle.year,
              make: vehicle.make,
              model: vehicle.model,
              trim: vehicle.trim,
              price: vehicle.price,
              mileage: vehicle.mileage,
              color: vehicle.color,
              status: vehicle.status,
              specs: vehicle.specs,
              images: vehicle.images,
              description: vehicle.description,
            }}
          />
        }
      />
      {/* Keyed so a refresh after saving re-seeds the form from the database. */}
      <VehicleForm key={vehicle.updatedAt} vehicle={vehicle} aiEnabled={aiEnabled} usdPerCad={usdPerCad} />
    </>
  );
}
