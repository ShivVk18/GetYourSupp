import type { CategorySlug, SourceId } from "../categories";
import type { Certification, LineSize, Product, ProductLine } from "../types";

const minOf = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.min(...v) : null;
};

function mostCommon<T>(xs: T[]): T {
  const counts = new Map<T, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Sizes are the same pack if they weigh (within 3%) or count the same, whatever
 * the label says: "8.8 lb" (3.99 kg) on one store is "4 kg" on another.
 */
function groupSizes(vs: Product[]) {
  const groups: Product[][] = [];
  const byWeight = vs.filter((v) => v.grams != null).sort((a, b) => a.grams! - b.grams!);
  for (const v of byWeight) {
    const last = groups.at(-1);
    const anchor = last?.[0].grams;
    if (last && anchor != null && (v.grams! - anchor) / anchor <= 0.03) last.push(v);
    else groups.push([v]);
  }
  const byOther = new Map<string, Product[]>();
  for (const v of vs.filter((x) => x.grams == null)) {
    const k = v.units != null ? `u${v.units}` : `s${v.size ?? "one"}`;
    byOther.set(k, [...(byOther.get(k) ?? []), v]);
  }
  return [...groups, ...byOther.values()];
}

function buildSize(variants: Product[]): LineSize {
  const live = variants.filter((v) => v.inStock);
  const pool = live.length ? live : variants;
  const best = pool.reduce((a, b) => (b.bestPrice < a.bestPrice ? b : a));
  const sorted = [...variants].sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.bestPrice - b.bestPrice);
  return {
    size: mostCommon(variants.map((v) => v.size ?? "One size")),
    grams: best.grams,
    units: best.units,
    bestPrice: best.bestPrice,
    bestSource: best.bestSource,
    mrp: Math.max(...variants.map((v) => v.mrp)),
    pricePerKg: best.pricePerKg,
    pricePerUnit: best.pricePerUnit,
    pricePerKgProtein: best.pricePerKgProtein,
    inStock: live.length > 0,
    valueScore: Math.max(...pool.map((v) => v.valueScore)),
    variants: sorted.map((v) => ({
      sku: v._id,
      flavour: v.flavour,
      bestPrice: v.bestPrice,
      inStock: v.inStock,
      offers: v.offers,
    })),
  };
}

export function buildLines(products: Product[], now: Date): ProductLine[] {
  const groups = new Map<string, Product[]>();
  for (const p of products) {
    const g = groups.get(p.line);
    if (g) g.push(p);
    else groups.set(p.line, [p]);
  }

  return [...groups.entries()].map(([slug, vs]) => {
    const lead = [...vs].sort((a, b) => b.reviews - a.reviews || Number(b.inStock) - Number(a.inStock))[0];

    const sizes = groupSizes(vs)
      .map(buildSize)
      .sort((a, b) => (a.grams ?? a.units ?? 0) - (b.grams ?? b.units ?? 0));
    const liveSizes = sizes.filter((s) => s.inStock);
    const pool = liveSizes.length ? liveSizes : sizes;

    const certs = new Map<string, Certification>();
    for (const v of [lead, ...vs]) for (const c of v.certifications) if (!certs.has(c.id)) certs.set(c.id, c);

    const withNutrition = vs.find((v) => v.proteinPct != null) ?? lead;
    const sources = new Set<SourceId>(vs.flatMap((v) => v.offers.map((o) => o.source)));

    return {
      _id: slug,
      name: lead.lineName,
      brand: lead.brand,
      brandId: lead.brandId,
      category: mostCommon(vs.map((v) => v.category)) as CategorySlug,
      subCategory: lead.subCategory,
      image: (vs.find((v) => v.inStock && v.image) ?? lead).image,
      rating: lead.rating,
      reviews: lead.reviews,
      proteinPct: withNutrition.proteinPct,
      servingSize: withNutrition.servingSize,
      proteinPerServing: withNutrition.proteinPerServing,
      veg: lead.veg,
      certifications: [...certs.values()],
      highlights: lead.highlights.length ? lead.highlights : (vs.find((v) => v.highlights.length)?.highlights ?? []),
      sizes,
      sources: [...sources],
      minPrice: Math.min(...pool.map((s) => s.bestPrice)),
      maxPrice: Math.max(...pool.map((s) => s.bestPrice)),
      bestPricePerKg: minOf(pool.map((s) => s.pricePerKg)),
      bestPricePerUnit: minOf(pool.map((s) => s.pricePerUnit)),
      bestPricePerKgProtein: minOf(pool.map((s) => s.pricePerKgProtein)),
      valueScore: Math.max(...pool.map((s) => s.valueScore)),
      inStock: liveSizes.length > 0,
      flavourCount: new Set(vs.map((v) => v.flavour ?? "")).size,
      updatedAt: now,
    };
  });
}
