import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getVehicleBySlug } from "@/lib/vehicles";
import { formatPrice, formatMileageBoth, formatPriceUsd } from "@/lib/format";
import { getUsdPerCad } from "@/lib/fx";
import { getVehicleTitle, hasPublicPrice } from "@/lib/vehicle-specs";

export const alt = "Vehicle listing — Edgeline Exports";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const MAX_COVER_BYTES = 8 * 1024 * 1024;
// Satori (behind ImageResponse) decodes JPEG and PNG only.
const SUPPORTED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);

/** Cover photo as a data URI, only from our own storage bucket (no SSRF). */
async function loadCoverPhoto(url: string | undefined): Promise<string | null> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!url || !base || !url.startsWith(`${base}/storage/v1/object/public/vehicle-images/`)) return null;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!SUPPORTED_TYPES.has(type)) return null;
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_COVER_BYTES) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.byteLength > MAX_COVER_BYTES) return null;
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

const STATUS_LABEL: Record<string, string> = {
  available: "For Sale",
  reserved: "Reserved",
  sold: "Sold",
};

export default async function Image({ params }: { params: { slug: string } }) {
  const logo = readFileSync(join(process.cwd(), "public/logo-dark-bg.png")).toString("base64");
  const vehicle = await getVehicleBySlug(params.slug).catch(() => null);
  const cover = await loadCoverPhoto(vehicle?.images[0]?.url);

  const title = vehicle ? getVehicleTitle(vehicle) : "Edgeline Exports";
  const status = vehicle ? STATUS_LABEL[vehicle.status] : null;
  const usdPerCad = await getUsdPerCad();
  const price =
    vehicle && vehicle.status !== "sold" && hasPublicPrice(vehicle)
      ? `${formatPrice(vehicle.price)} · ${formatPriceUsd(vehicle.price, usdPerCad)}`
      : null;
  const mileage = vehicle && vehicle.mileage > 0 ? formatMileageBoth(vehicle.mileage) : null;
  const isSold = vehicle?.status === "sold";

  return new ImageResponse(
    (
      <div style={{ height: "100%", width: "100%", display: "flex", position: "relative", backgroundColor: "#0a0a0a" }}>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            width={1200}
            height={630}
            style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }}
          />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage: cover
              ? "linear-gradient(90deg, rgba(10,10,10,0.92) 0%, rgba(10,10,10,0.7) 42%, rgba(10,10,10,0.05) 75%)"
              : "radial-gradient(circle at 80% 30%, rgba(196,30,42,0.35), rgba(10,10,10,0) 60%)",
          }}
        />
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 10, backgroundColor: "#c41e2a" }} />

        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 680,
            height: "100%",
            padding: "56px 64px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${logo}`} width={200} height={107} alt="" />

          <div style={{ display: "flex", flexDirection: "column" }}>
            {status && (
              <div style={{ display: "flex" }}>
                <div
                  style={{
                    display: "flex",
                    padding: "8px 22px",
                    backgroundColor: isSold ? "#ffffff" : "#c41e2a",
                    color: isSold ? "#c41e2a" : "#ffffff",
                    fontSize: 24,
                    fontWeight: 700,
                    letterSpacing: 6,
                    textTransform: "uppercase",
                  }}
                >
                  {status}
                </div>
              </div>
            )}
            <div style={{ display: "flex", marginTop: 24, fontSize: 58, color: "#ffffff", fontWeight: 700, lineHeight: 1.1 }}>
              {title}
            </div>
            {(mileage || price) && (
              <div style={{ display: "flex", alignItems: "center", marginTop: 20, fontSize: 28, flexWrap: "wrap", color: "rgba(255,255,255,0.75)" }}>
                {mileage && <div style={{ display: "flex" }}>{mileage}</div>}
                {mileage && price && <div style={{ display: "flex", margin: "0 16px", color: "#c41e2a" }}>/</div>}
                {price && <div style={{ display: "flex", color: "#ffffff", fontWeight: 700 }}>{price}</div>}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
