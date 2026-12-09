import AnalyticsConsent from "@/components/analytics/AnalyticsConsent";
import { getGaMeasurementId } from "@/lib/analytics";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";

// Renders nothing unless a real GA4 measurement ID is configured. With one,
// it asks for consent first (see AnalyticsConsent).
export default async function GoogleAnalytics() {
  const measurementId = getGaMeasurementId();
  if (!measurementId) return null;

  const t = getDictionary(await getLocale());
  return <AnalyticsConsent measurementId={measurementId} labels={t.consent} />;
}
