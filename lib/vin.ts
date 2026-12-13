// A vehicle identification number is 17 letters and digits, never I, O or Q
// (ISO 3779). Shared by the admin form, the API and the structured data.

export const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
export const VIN_ERROR = "A VIN is 17 letters and numbers, with no I, O or Q.";

/** Upper-case, with spaces and dashes (common when copying a VIN) removed. */
export function normalizeVin(value: string): string {
  return value.replace(/[\s-]+/g, "").toUpperCase();
}

/** Blank counts as valid: the VIN is optional. */
export function isValidVin(value: string | undefined | null): boolean {
  const vin = normalizeVin(value ?? "");
  return vin === "" || VIN_PATTERN.test(vin);
}
