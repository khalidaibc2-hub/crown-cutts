import seedJson from "./seed-data.json";
import type {
  SalonInfo,
  CategoryMeta,
  Service,
  Stylist,
  Review,
  GalleryItem,
  StatItem,
} from "./types";

interface SeedData {
  SALON: SalonInfo;
  CATEGORIES: string[];
  CATEGORY_IMAGES: Record<string, CategoryMeta>;
  SERVICES: Service[];
  STYLISTS: Stylist[];
  TIME_SLOTS: string[];
  REVIEWS: Review[];
  GALLERY: GalleryItem[];
  STATS: StatItem[];
  MARQUEE_WORDS: string[];
  HERO_IMAGE: string;
}

const seed = seedJson as SeedData;

export const SALON: SalonInfo = seed.SALON;
export const CATEGORIES: string[] = seed.CATEGORIES;
export const CATEGORY_IMAGES: Record<string, CategoryMeta> = seed.CATEGORY_IMAGES;
export const SERVICES: Service[] = seed.SERVICES;
export const STYLISTS: Stylist[] = seed.STYLISTS.map((s, idx) => ({
  ...s,
  id: s.id ?? idx + 1,
  commissionRate: s.commissionRate ?? (idx === 2 ? 0.45 : 0.4),
}));
export const TIME_SLOTS: string[] = seed.TIME_SLOTS;
export const REVIEWS: Review[] = seed.REVIEWS;
export const GALLERY: GalleryItem[] = seed.GALLERY;
export const STATS: StatItem[] = seed.STATS;
export const MARQUEE_WORDS: string[] = seed.MARQUEE_WORDS;
export const HERO_IMAGE: string = seed.HERO_IMAGE;

export function formatRs(n: number): string {
  return "Rs " + Number(n || 0).toLocaleString("en-US");
}

export function formatDuration(m: number): string {
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return `${h}h${rem ? ` ${rem}m` : ""}`;
  }
  return `${m} min`;
}

export function buildWaLink(text: string): string {
  return `https://wa.me/${SALON.whatsapp}?text=${encodeURIComponent(text)}`;
}
