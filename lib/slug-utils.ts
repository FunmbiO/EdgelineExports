const MAX_SLUG_LENGTH = 80;

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface SlugIdentity {
  year: number;
  make: string;
  model: string;
  trim?: string | null;
}

export function buildVehicleSlugBase({ year, make, model, trim }: SlugIdentity): string {
  const modelSlug = slugify(model);
  const trimSlug = trim ? slugify(trim) : "";
  // Skip the trim when the model field already carries it ("911 GT3 RS" + "GT3 RS").
  const includeTrim =
    trimSlug !== "" && modelSlug !== trimSlug && !modelSlug.endsWith(`-${trimSlug}`);

  const base = [String(year), slugify(make), modelSlug, includeTrim ? trimSlug : ""]
    .filter(Boolean)
    .join("-");

  if (base.length <= MAX_SLUG_LENGTH) return base || "vehicle";
  return base.slice(0, MAX_SLUG_LENGTH).replace(/-[^-]*$/, "") || "vehicle";
}

export function identityChanged(
  current: SlugIdentity,
  next: Partial<SlugIdentity>,
): boolean {
  const norm = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim().toLowerCase());
  return (["year", "make", "model", "trim"] as const).some(
    (key) => key in next && norm(next[key]) !== norm(current[key]),
  );
}
