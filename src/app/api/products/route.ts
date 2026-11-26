import { connection, type NextRequest } from "next/server";
import type { Document, Filter } from "mongodb";
import { BRANDS, CATEGORIES, SOURCE_IDS, type SourceId } from "@/lib/categories";
import { collections } from "@/lib/db";
import type { ProductLine } from "@/lib/types";

const SORTS: Record<string, Document> = {
  value: { valueScore: -1, unitPrice: 1 },
  protein: { hasProtein: -1, bestPricePerKgProtein: 1 }, // ₹ per kg of protein, unknowns last
  unit: { measure: 1, unitPrice: 1 }, // ₹/kg first, then ₹/unit, each ascending
  price: { minPrice: 1 },
  rating: { rating: -1, reviews: -1 },
};

/**
 * GET /api/products — one row per product (all sizes and flavours inside).
 *   category, brand, q, source, minRating, maxPrice, certified=1, inStock=1 (default),
 *   sort=value|protein|unit|price|rating, page, limit
 */
export async function GET(req: NextRequest) {
  await connection();
  const sp = req.nextUrl.searchParams;
  const category = sp.get("category");
  const brand = sp.get("brand");
  const q = sp.get("q")?.trim();
  const source = sp.get("source");
  const minRating = Number(sp.get("minRating") ?? 0);
  const maxPrice = Number(sp.get("maxPrice") ?? 0);
  const inStock = sp.get("inStock") !== "0";
  const certified = sp.get("certified") === "1";
  const sort = SORTS[sp.get("sort") ?? "value"] ?? SORTS.value;
  const limit = Math.min(Number(sp.get("limit") ?? 40), 200);
  const page = Math.max(Number(sp.get("page") ?? 1), 1);

  const base: Filter<ProductLine> = {};
  if (inStock) base.inStock = true;
  if (source && SOURCE_IDS.includes(source as SourceId)) base.sources = source as SourceId;
  if (minRating > 0) base.rating = { $gte: minRating };
  if (maxPrice > 0) base.minPrice = { $lte: maxPrice };
  if (certified) base["certifications.0"] = { $exists: true };
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    base.$or = [{ name: rx }, { subCategory: rx }, { "sizes.variants.flavour": rx }];
  }
  const byCategory = category && category !== "all" ? { category } : {};
  const byBrand = brand && brand !== "all" ? { brandId: brand } : {};
  const match = { ...base, ...byCategory, ...byBrand };

  const { lines, runs } = await collections();
  const [res] = await lines
    .aggregate([
      { $match: match },
      {
        $addFields: {
          unitPrice: {
            $ifNull: ["$bestPricePerKgProtein", { $ifNull: ["$bestPricePerKg", { $ifNull: ["$bestPricePerUnit", "$minPrice"] }] }],
          },
          measure: {
            $cond: [{ $ne: ["$bestPricePerKg", null] }, 0, { $cond: [{ $ne: ["$bestPricePerUnit", null] }, 1, 2] }],
          },
          hasProtein: { $cond: [{ $ne: ["$bestPricePerKgProtein", null] }, 1, 0] },
        },
      },
      {
        $facet: {
          items: [
            { $sort: { ...sort, _id: 1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $project: { highlights: 0, "sizes.variants": 0 } },
          ],
          total: [{ $count: "n" }],
          stats: [{ $group: { _id: null, min: { $min: "$minPrice" }, max: { $max: "$maxPrice" } } }],
        },
      },
    ])
    .toArray();

  // Counts for each facet respect every other active filter.
  const [counts, brandCounts] = await Promise.all([
    lines.aggregate([{ $match: { ...base, ...byBrand } }, { $group: { _id: "$category", n: { $sum: 1 } } }]).toArray(),
    lines.aggregate([{ $match: { ...base, ...byCategory } }, { $group: { _id: "$brandId", n: { $sum: 1 } } }]).toArray(),
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  const brandMap = Object.fromEntries(brandCounts.map((c) => [c._id, c.n]));
  const lastRun = await runs.find({ status: { $ne: "running" } }).sort({ startedAt: -1 }).limit(1).next();

  return Response.json({
    items: res.items,
    total: res.total[0]?.n ?? 0,
    page,
    limit,
    priceRange: res.stats[0] ? { min: res.stats[0].min, max: res.stats[0].max } : null,
    categories: CATEGORIES.map((c) => ({ slug: c.slug, label: c.label, count: countMap[c.slug] ?? 0 })),
    brands: BRANDS.map((b) => ({ id: b.id, label: b.label, count: brandMap[b.id] ?? 0 })),
    lastUpdated: lastRun?.finishedAt ?? null,
  });
}
