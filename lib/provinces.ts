export const PROVINCES = [
  { value: "AB", en: "Alberta", fr: "Alberta" },
  { value: "BC", en: "British Columbia", fr: "Colombie-Britannique" },
  { value: "MB", en: "Manitoba", fr: "Manitoba" },
  { value: "NB", en: "New Brunswick", fr: "Nouveau-Brunswick" },
  { value: "NL", en: "Newfoundland and Labrador", fr: "Terre-Neuve-et-Labrador" },
  { value: "NS", en: "Nova Scotia", fr: "Nouvelle-Écosse" },
  { value: "NT", en: "Northwest Territories", fr: "Territoires du Nord-Ouest" },
  { value: "NU", en: "Nunavut", fr: "Nunavut" },
  { value: "ON", en: "Ontario", fr: "Ontario" },
  { value: "PE", en: "Prince Edward Island", fr: "Île-du-Prince-Édouard" },
  { value: "QC", en: "Quebec", fr: "Québec" },
  { value: "SK", en: "Saskatchewan", fr: "Saskatchewan" },
  { value: "YT", en: "Yukon", fr: "Yukon" },
  { value: "US", en: "United States", fr: "États-Unis" },
] as const;

export type ProvinceCode = (typeof PROVINCES)[number]["value"];
export const PROVINCE_CODES = PROVINCES.map((p) => p.value) as [ProvinceCode, ...ProvinceCode[]];

export function provinceName(code: string | null | undefined, locale: "en" | "fr" = "en"): string {
  const match = PROVINCES.find((p) => p.value === code);
  return match ? match[locale] : code ?? "";
}
