import SiteChrome from "@/components/layout/SiteChrome";
import NotFoundContent from "@/components/layout/NotFoundContent";

// Unmatched URLs render outside the (site) group, so they bring the site frame with them.
export default function NotFound() {
  return (
    <SiteChrome>
      <NotFoundContent />
    </SiteChrome>
  );
}
