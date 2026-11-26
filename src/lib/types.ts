import type { CategorySlug, SourceId } from "./categories";

export interface Offer {
  source: SourceId;
  price: number;
  mrp: number;
  discount: number;
  inStock: boolean;
  url: string;
  scrapedAt: Date;
}

export interface Product {
  _id: string; // shared SKU code (oldVarId), identical on MuscleBlaze & HealthKart
  name: string;
  baseName: string;
  brand: string;
  category: CategorySlug;
  subCategory: string;
  image: string | null;
  flavour: string | null;
  size: string | null;
  grams: number | null; // net weight, if sold by weight/volume
  units: number | null; // count, if sold as tablets/capsules/bars
  rating: number | null;
  reviews: number;
  offers: Offer[];
  bestPrice: number;
  bestSource: SourceId;
  mrp: number;
  inStock: boolean;
  pricePerKg: number | null;
  pricePerUnit: number | null;
  valueScore: number; // 0–100: high rating + low unit price within category
  updatedAt: Date;
}

export interface ScrapeRun {
  _id?: unknown;
  startedAt: Date;
  finishedAt?: Date;
  status: "running" | "ok" | "error";
  counts?: Record<string, number>;
  errors?: string[];
}
