export type PostType = "for-sale" | "sold";

export const POST_FORMATS = {
  portrait: { width: 1080, height: 1350, label: "4:5 Portrait (1080×1350)" },
  square: { width: 1080, height: 1080, label: "1:1 Square (1080×1080)" },
} as const;
export type PostFormat = keyof typeof POST_FORMATS;

export type SlideKind = "cover" | "photo" | "specs" | "closing";

/** fill = photo covers the whole slide; fit = whole photo shown on a branded backdrop. */
export type ImageFit = "fill" | "fit";

export interface ImageTransform {
  fit: ImageFit;
  /** 1 = fitted to its box; up to 3. */
  zoom: number;
  /** -1..1: where the photo sits within its overflow (0 = centred). */
  offsetX: number;
  offsetY: number;
}

export interface Slide {
  id: string;
  kind: SlideKind;
  imageUrl?: string;
  transform: ImageTransform;
}

export type LogoPosition = "top-left" | "top-right";
export type BackdropStyle = "brand" | "blur";

export interface SpecRow {
  label: string;
  value: string;
}

export interface PostContent {
  postType: PostType;
  headline: string;
  year: string;
  make: string;
  model: string;
  trim: string;
  priceText: string;
  showPrice: boolean;
  showSlideNumbers: boolean;
  showModelOnPhotos: boolean;
  logoPosition: LogoPosition;
  backdrop: BackdropStyle;
  specRows: SpecRow[];
  closingEyebrow: string;
  closingHeadline: string;
  closingBody: string;
  website: string;
  contactLines: string[];
}

export const MAX_SLIDES = 20;
export const MIN_RECOMMENDED_SLIDES = 5;
export const INSTAGRAM_CAPTION_LIMIT = 2200;
