const MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
const VALID_ID = /^G-[A-Z0-9]{4,20}$/;

/** The Google Analytics 4 ID, or null when none is configured (analytics and the consent prompt stay off). */
export function getGaMeasurementId(): string | null {
  return VALID_ID.test(MEASUREMENT_ID) ? MEASUREMENT_ID : null;
}
