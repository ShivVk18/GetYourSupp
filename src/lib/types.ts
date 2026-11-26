import type { BrandId, CategorySlug, SourceId } from "./categories";

export interface Offer {
  source: SourceId;
  price: number;
  mrp: number;
  discount: number;
  inStock: boolean;
  url: string;
  scrapedAt: Date;
}

export type CertificationId = "labdoor" | "informed-choice" | "trustified" | "nabl" | "sgs" | "gmp";

/** A certification or third-party test the brand claims on its listing. */
export interface Certification {
  id: CertificationId;
  label: string; // "Trustified Gold"
  body: string; // who issues it
  evidence: string; // the sentence on the listing that claims it
}

/** One sellable variant: a product in one size and one flavour. */
export interface Product {
  _id: string; // shared SKU code (oldVarId) on MuscleBlaze & HealthKart; "1mg-<id>" for 1mg-only listings
  line: string; // slug of the product line it belongs to
  lineName: string;
  name: string;
  baseName: string;
  brand: string; // display name, e.g. "Optimum Nutrition"
  brandId: BrandId;
  category: CategorySlug;
  subCategory: string;
  image: string | null;
  flavour: string | null;
  size: string | null;
  grams: number | null; // net weight, if sold by weight/volume
  units: number | null; // count, if sold as tablets/capsules/bars
  rating: number | null;
  reviews: number;
  proteinPct: number | null; // protein % per serving, from the listing
  servings: number | null;
  servingSize: string | null;
  proteinPerServing: string | null;
  veg: boolean | null;
  certifications: Certification[];
  highlights: string[];
  offers: Offer[];
  bestPrice: number;
  bestSource: SourceId;
  mrp: number;
  inStock: boolean;
  pricePerKg: number | null;
  pricePerUnit: number | null;
  pricePerKgProtein: number | null; // ₹ per kg of actual protein
  valueScore: number; // 0–100: high rating + low unit price within category
  updatedAt: Date;
}

/** One size of a product line, with every flavour sold in that size. */
export interface LineSize {
  size: string;
  grams: number | null;
  units: number | null;
  bestPrice: number;
  bestSource: SourceId;
  mrp: number;
  pricePerKg: number | null;
  pricePerUnit: number | null;
  pricePerKgProtein: number | null;
  inStock: boolean;
  valueScore: number;
  variants: {
    sku: string;
    flavour: string | null;
    bestPrice: number;
    inStock: boolean;
    offers: Offer[];
  }[];
}

/** A product in all its sizes and flavours: one row in the dashboard, one page. */
export interface ProductLine {
  _id: string; // slug
  name: string;
  brand: string;
  brandId: BrandId;
  category: CategorySlug;
  subCategory: string;
  image: string | null;
  rating: number | null;
  reviews: number;
  proteinPct: number | null;
  servingSize: string | null;
  proteinPerServing: string | null;
  veg: boolean | null;
  certifications: Certification[];
  highlights: string[];
  sizes: LineSize[];
  sources: SourceId[];
  minPrice: number; // cheapest in-stock pack
  maxPrice: number;
  bestPricePerKg: number | null;
  bestPricePerUnit: number | null;
  bestPricePerKgProtein: number | null;
  valueScore: number; // best in-stock size
  inStock: boolean;
  flavourCount: number;
  updatedAt: Date;
}

export interface ScrapeRun {
  _id?: unknown;
  startedAt: Date;
  finishedAt?: Date;
  status: "running" | "ok" | "error";
  step?: string; // what the running scrape is doing now
  counts?: Record<string, number>;
  errors?: string[];
}
