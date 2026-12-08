import type { Metadata } from "next";
import VehicleForm from "@/components/admin/VehicleForm";
import { PageHeader } from "@/components/admin/ui/ui";
import { isAiConfigured } from "@/lib/ai/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Add vehicle" };

export default function NewVehiclePage() {
  return (
    <>
      <PageHeader
        back={{ href: "/admin/inventory", label: "Inventory" }}
        title="Add vehicle"
        description="Start with the car's name — AI autofill can complete the specs. It stays a draft until you publish it."
      />
      <VehicleForm aiEnabled={isAiConfigured()} />
    </>
  );
}
