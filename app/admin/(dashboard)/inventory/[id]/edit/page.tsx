import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapVehicleRow, type VehicleRow } from "@/lib/vehicles";
import VehicleForm from "@/components/admin/VehicleForm";
import SocialPostButtons from "@/components/admin/social/SocialPostButtons";
import type { Vehicle } from "@/types/vehicle";
import { isAiConfigured } from "@/lib/ai/config";
import { getVehicleTitle } from "@/lib/vehicle-specs";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getVehicleById(id: string): Promise<Vehicle | null> {
  if (!UUID_PATTERN.test(id)) return null;
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("vehicles")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    return data ? mapVehicleRow(data as VehicleRow) : null;
  } catch (err) {
    console.error("Failed to load vehicle for edit:", err);
    return null;
  }
}

export default async function EditVehiclePage({ params }: { params: { id: string } }) {
  const vehicle = await getVehicleById(params.id);
  if (!vehicle) notFound();
  const aiEnabled = isAiConfigured();

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-edgeline-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-edgeline-white">Edit Vehicle</h1>
          <p className="mt-1 font-body text-sm text-edgeline-white/50">
            {getVehicleTitle(vehicle)}
            {vehicle.status !== "draft" && (
              <>
                {" · "}
                <Link
                  href={`/inventory/${vehicle.slug}`}
                  target="_blank"
                  className="underline decoration-edgeline-white/30 hover:text-edgeline-red"
                >
                  View live listing ↗
                </Link>
              </>
            )}
          </p>
        </div>
        <SocialPostButtons
          aiEnabled={aiEnabled}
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
      </div>
      <div className="mt-8">
        <VehicleForm vehicle={vehicle} aiEnabled={aiEnabled} />
      </div>
    </div>
  );
}
