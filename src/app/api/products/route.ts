import { connection, type NextRequest } from "next/server";
import type { Document, Filter } from "mongodb";
import { CATEGORIES } from "@/lib/categories";
import { collections } from "@/lib/db";
import type { Product } from "@/lib/types";

const SORTS: Record<string, Document> = {
  value: { valueScore: -1, unitPrice: 1 },
  price: { bestPrice: 1 },
  unit: { measure: 1, unitPrice: 1 }, // ₹/kg items first, then ₹/unit, each ascending
  rating: { rating: -1, reviews: -1 },
  discount: { discountPct: -1 },
};

/**
 * GET /api/products
 *   category, q, source, minRating, minPrice, maxPrice,
 *   inStock=1 (default), group=1 (default: one card per product+size, cheapest flavour),
 *   sort=value|price|unit|rating|discount, page, limit
 */
export async function GET(req: NextRequest) {
  await connection();
  const sp = req.nextUrl.searchParams;
  const category = sp.get("category");
  const q = sp.get("q")?.trim();
  const source = sp.get("source");
  const minRating = Number(sp.get("minRating") ?? 0);
  const minPrice = Number(sp.get("minPrice") ?? 0);
  const maxPrice = Number(sp.get("maxPrice") ?? 0);
  const inStock = sp.get("inStock") !== "0";
  const group = sp.get("group") !== "0";
  const sort = SORTS[sp.get("sort") ?? "value"] ?? SORTS.value;
  const limit = Math.min(Number(sp.get("limit") ?? 48), 200);
  const page = Math.max(Number(sp.get("page") ?? 1), 1);

  // Filters shared by the result list and the category counts.
  const base: Filter<Product> = {};
  if (inStock) base.inStock = true;
  if (source === "muscleblaze" || source === "healthkart") base["offers.source"] = source;
  if (minRating > 0) base.rating = { $gte: minRating };
  if (minPrice > 0 || maxPrice > 0) {
    base.bestPrice = { ...(minPrice > 0 && { $gte: minPrice }), ...(maxPrice > 0 && { $lte: maxPrice }) };
  }
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    base.$or = [{ name: rx }, { flavour: rx }, { subCategory: rx }];
  }
  const match = { ...base, ...(category && category !== "all" && { category }) };

  const derive = {
    $addFields: {
      unitPrice: { $ifNull: ["$pricePerKg", { $ifNull: ["$pricePerUnit", "$bestPrice"] }] },
      measure: { $cond: [{ $ne: ["$pricePerKg", null] }, 0, { $cond: [{ $ne: ["$pricePerUnit", null] }, 1, 2] }] },
      discountPct: {
        $cond: [{ $gt: ["$mrp", 0] }, { $divide: [{ $subtract: ["$mrp", "$bestPrice"] }, "$mrp"] }, 0],
      },
    },
  };
  // Collapse flavours: one row per product + pack size, keeping the cheapest flavour.
  const grouping: Document[] = group
    ? [
        { $sort: { bestPrice: 1, reviews: -1 } },
        {
          $group: {
            _id: { b: "$baseName", g: "$grams", u: "$units" },
            doc: { $first: "$$ROOT" },
            flavours: { $addToSet: "$flavour" },
          },
        },
        { $replaceRoot: { newRoot: { $mergeObjects: ["$doc", { flavourCount: { $size: "$flavours" } }] } } },
      ]
    : [];

  const { products, runs } = await collections();
  const [res] = await products
    .aggregate([
      { $match: match },
      ...grouping,
      derive,
      {
        $facet: {
          items: [{ $sort: { ...sort, _id: 1 } }, { $skip: (page - 1) * limit }, { $limit: limit }],
          total: [{ $count: "n" }],
          stats: [{ $group: { _id: null, min: { $min: "$bestPrice" }, max: { $max: "$bestPrice" } } }],
        },
      },
    ])
    .toArray();

  const counts = await products
    .aggregate([{ $match: base }, ...grouping, { $group: { _id: "$category", n: { $sum: 1 } } }])
    .toArray();
  const countMap = Object.fromEntries(counts.map((c) => [c._id, c.n]));

  const lastRun = await runs.find({ status: { $ne: "running" } }).sort({ startedAt: -1 }).limit(1).next();

  return Response.json({
    items: res.items,
    total: res.total[0]?.n ?? 0,
    page,
    limit,
    priceRange: res.stats[0] ? { min: res.stats[0].min, max: res.stats[0].max } : null,
    categories: CATEGORIES.map((c) => ({ slug: c.slug, label: c.label, count: countMap[c.slug] ?? 0 })),
    lastUpdated: lastRun?.finishedAt ?? null,
  });
}
