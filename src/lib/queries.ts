import "server-only";
import { CATEGORIES } from "./categories";
import { collections } from "./db";
import { shortName } from "./format";
import type { Product } from "./types";

/**
 * MuscleBlaze and HealthKart both list it (same SKU, an exact like-for-like) and
 * nothing is out of stock. Their offers are always stored first and second.
 */
const BOTH_IN_STOCK = {
  "offers.source": { $all: ["muscleblaze", "healthkart"] },
  offers: { $not: { $elemMatch: { inStock: false } } },
};

/** The most-reviewed product whose price differs between the two stores. */
export async function featuredComparison(): Promise<Product | null> {
  const { products } = await collections();
  const [p] = await products
    .aggregate<Product>([
      { $match: BOTH_IN_STOCK },
      {
        $match: {
          $expr: { $ne: [{ $arrayElemAt: ["$offers.price", 0] }, { $arrayElemAt: ["$offers.price", 1] }] },
        },
      },
      { $sort: { reviews: -1, bestPrice: 1 } },
      { $limit: 1 },
    ])
    .toArray();
  return p ?? null;
}

export interface StoreStats {
  matched: number;
  same: number;
  healthkartCheaper: number;
  muscleblazeCheaper: number;
  biggestSaving: number;
  products: number;
  lastUpdated: Date | null;
}

export async function storeStats(): Promise<StoreStats> {
  const { products, runs } = await collections();
  const both = await products
    .find(BOTH_IN_STOCK, { projection: { offers: 1 } })
    .toArray();
  let same = 0, hk = 0, mb = 0, biggest = 0;
  for (const p of both) {
    const m = p.offers.find((o) => o.source === "muscleblaze")!;
    const h = p.offers.find((o) => o.source === "healthkart")!;
    if (m.price === h.price) same++;
    else if (h.price < m.price) hk++;
    else mb++;
    biggest = Math.max(biggest, Math.abs(m.price - h.price));
  }
  const last = await runs.find({ status: "ok" }).sort({ startedAt: -1 }).limit(1).next();
  return {
    matched: both.length,
    same,
    healthkartCheaper: hk,
    muscleblazeCheaper: mb,
    biggestSaving: biggest,
    products: await products.countDocuments(),
    lastUpdated: last?.finishedAt ?? null,
  };
}

export interface CategorySummary {
  slug: string;
  label: string;
  count: number;
  best: { name: string; brand: string; unitPrice: number; perKg: boolean; rating: number | null } | null;
}

/** For each category: how many products, and the best-value in-stock pick. */
export async function categorySummaries(): Promise<CategorySummary[]> {
  const { products } = await collections();
  const rows = await products
    .aggregate<{ _id: string; count: number; top: Product }>([
      { $match: { inStock: true } },
      { $sort: { valueScore: -1, bestPrice: 1 } },
      { $group: { _id: "$category", count: { $sum: 1 }, top: { $first: "$$ROOT" } } },
    ])
    .toArray();
  const byCat = new Map(rows.map((r) => [r._id, r]));
  return CATEGORIES.map((c) => {
    const r = byCat.get(c.slug);
    const t = r?.top;
    return {
      slug: c.slug,
      label: c.label,
      count: r?.count ?? 0,
      best: t
        ? {
            // "ATOM NXT Protein - Yeast Protein with DigeZyme" -> "ATOM NXT Protein"
            name: shortName(t.lineName)
              .split(/\s+[-–|]\s+|\s+with\s+/i)[0]
              .split(/\s+/)
              .slice(0, 4)
              .join(" "),
            brand: t.brand,
            unitPrice: t.pricePerKg ?? t.pricePerUnit ?? t.bestPrice,
            perKg: t.pricePerKg != null,
            rating: t.rating,
          }
        : null,
    };
  });
}

/** The most-reviewed products whose price differs between the two stores, one per product line. */
export async function differingPrices(limit = 6) {
  const { products } = await collections();
  return products
    .aggregate<Product>([
      { $match: BOTH_IN_STOCK },
      {
        $match: {
          $expr: { $ne: [{ $arrayElemAt: ["$offers.price", 0] }, { $arrayElemAt: ["$offers.price", 1] }] },
        },
      },
      { $sort: { reviews: -1, bestPrice: 1 } },
      { $group: { _id: "$baseName", doc: { $first: "$$ROOT" }, reviews: { $first: "$reviews" } } },
      { $sort: { reviews: -1 } },
      { $limit: limit },
      { $replaceRoot: { newRoot: "$doc" } },
    ])
    .toArray();
}

/** The top value pick in a category, for the worked example of the score. */
export async function topValue(category: string) {
  const { products } = await collections();
  return products.findOne({ category, inStock: true } as never, { sort: { valueScore: -1, reviews: -1 } });
}

/** One product line, plus up to four alternatives from the same shelf. */
export async function getLine(slug: string) {
  const { lines } = await collections();
  const line = await lines.findOne({ _id: slug });
  if (!line) return null;
  const alternatives = await lines
    .find(
      { category: line.category, inStock: true, _id: { $ne: slug } },
      { sort: { valueScore: -1 }, limit: 4, projection: { highlights: 0, "sizes.variants": 0 } },
    )
    .toArray();
  return { line, alternatives };
}
