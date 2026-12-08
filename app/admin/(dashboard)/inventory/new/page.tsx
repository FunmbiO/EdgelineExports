import VehicleForm from "@/components/admin/VehicleForm";
import { isAiConfigured } from "@/lib/ai/config";

export const dynamic = "force-dynamic";

export default function NewVehiclePage() {
  return (
    <div>
      <h1 className="font-display text-3xl text-edgeline-white">Add Vehicle</h1>
      <div className="mt-8">
        <VehicleForm aiEnabled={isAiConfigured()} />
      </div>
    </div>
  );
}
