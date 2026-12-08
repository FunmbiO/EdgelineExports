"use client";

import { useRouter } from "next/navigation";
import { requestJson, useConfirm, useToast } from "@/components/admin/ui/feedback";
import { VEHICLE_STATUS_META } from "@/components/admin/ui/ui";
import type { VehicleStatus } from "@/types/vehicle";

type VehicleRef = { id: string; title: string; status: VehicleStatus };

/**
 * Status changes and deletion for a vehicle, with confirmation, toasts and
 * undo. `onLocalChange` lets a list update optimistically and roll back.
 */
export function useVehicleActions() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();

  async function putStatus(id: string, status: VehicleStatus) {
    await requestJson(`/api/admin/vehicles/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
  }

  async function setStatus(vehicle: VehicleRef, next: VehicleStatus, onLocalChange?: (status: VehicleStatus) => void) {
    const previous = vehicle.status;
    if (previous === next) return true;
    onLocalChange?.(next);
    try {
      await putStatus(vehicle.id, next);
      router.refresh();
      toast({
        tone: "success",
        title: `Marked ${VEHICLE_STATUS_META[next].label.toLowerCase()}`,
        description: next === "draft" ? `${vehicle.title} is hidden from the website.` : vehicle.title,
        action: { label: "Undo", onClick: () => void undo(vehicle, previous, onLocalChange) },
      });
      return true;
    } catch (err) {
      onLocalChange?.(previous);
      toast({ tone: "error", title: "Status not changed", description: err instanceof Error ? err.message : undefined });
      return false;
    }
  }

  async function undo(vehicle: VehicleRef, previous: VehicleStatus, onLocalChange?: (status: VehicleStatus) => void) {
    onLocalChange?.(previous);
    try {
      await putStatus(vehicle.id, previous);
      router.refresh();
      toast({ tone: "info", title: "Change undone" });
    } catch (err) {
      toast({ tone: "error", title: "Couldn't undo", description: err instanceof Error ? err.message : undefined });
    }
  }

  async function remove(vehicle: { id: string; title: string }, onRemoved?: () => void) {
    const ok = await confirm({
      title: `Delete ${vehicle.title}?`,
      description: "The listing and its photos will be permanently removed. This can't be undone.",
      confirmLabel: "Delete vehicle",
      tone: "danger",
    });
    if (!ok) return false;
    try {
      await requestJson(`/api/admin/vehicles/${vehicle.id}`, { method: "DELETE" });
      onRemoved?.();
      toast({ tone: "success", title: "Vehicle deleted", description: vehicle.title });
      router.refresh();
      return true;
    } catch (err) {
      toast({ tone: "error", title: "Couldn't delete the vehicle", description: err instanceof Error ? err.message : undefined });
      return false;
    }
  }

  return { setStatus, remove };
}

/** Status transitions offered in action menus, in a sensible order. */
export function statusActions(current: VehicleStatus): { status: VehicleStatus; label: string }[] {
  const all: { status: VehicleStatus; label: string }[] = [
    { status: "available", label: current === "draft" ? "Publish (available)" : "Mark as available" },
    { status: "reserved", label: "Mark as reserved" },
    { status: "sold", label: "Mark as sold" },
    { status: "draft", label: "Unpublish (move to drafts)" },
  ];
  return all.filter((a) => a.status !== current);
}
