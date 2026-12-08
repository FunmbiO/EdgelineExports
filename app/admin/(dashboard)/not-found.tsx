import { EmptyState, LinkButton } from "@/components/admin/ui/ui";

export default function AdminNotFound() {
  return (
    <EmptyState
      title="Not found"
      description="This item may have been deleted, or the link is out of date."
      action={<LinkButton href="/admin/inventory">Back to inventory</LinkButton>}
    />
  );
}
