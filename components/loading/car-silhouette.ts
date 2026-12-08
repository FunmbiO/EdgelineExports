// Side profile of a low, long-hood GT with a fastback and ducktail, drawn
// as strokes so it can be revealed with stroke-dashoffset. Coordinates are
// in a 660×200 viewBox; the car faces right.

export const CAR_VIEWBOX = "0 0 660 200";

export const CAR_BODY_PATH =
  "M72 150L105 150A45 45 0 0 1 195 150L443 150A45 45 0 0 1 533 150L590 150" +
  "C604 150 613 144 615 134C617 124 612 117 600 113C566 104 504 97 452 92" +
  "C432 90 416 88 404 86C382 70 352 58 312 55C276 52 244 57 214 68" +
  "C182 80 136 96 86 103C74 105 64 108 58 114C52 121 52 140 60 147C63 149 67 150 72 150Z";

export const CAR_DETAIL_PATHS = [
  // glasshouse
  "M392 88C372 73 346 63 312 61C280 59 254 63 230 72C238 78 246 84 252 90L392 88Z",
  // B-pillar
  "M312 61L318 89",
  // sill crease
  "M440 134C380 130 280 130 200 136",
  // side blade
  "M222 103C236 101 252 102 266 107",
];

export const CAR_LIGHT_PATHS = [
  "M606 118L580 112", // headlight
  "M60 117L84 110", // taillight
];

export const CAR_WHEELS = [
  { cx: 150, cy: 150 },
  { cx: 488, cy: 150 },
];

export const CAR_GROUND_Y = 189;

export function spokePaths(cx: number, cy: number, inner = 7, outer = 23, count = 5): string {
  return Array.from({ length: count }, (_, i) => {
    const angle = (-90 + (360 / count) * i) * (Math.PI / 180);
    const x1 = cx + Math.cos(angle) * inner;
    const y1 = cy + Math.sin(angle) * inner;
    const x2 = cx + Math.cos(angle) * outer;
    const y2 = cy + Math.sin(angle) * outer;
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }).join("");
}
