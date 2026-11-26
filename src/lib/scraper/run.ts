import {
  brandByHkName,
  BRANDS,
  CATEGORIES,
  categoryFromHk,
  SOURCE_IDS,
  type Brand,
  type CategorySlug,
  type SourceId,
} from "../categories";
import { collections } from "../db";
import type { Offer, Product } from "../types";
import { buildLines } from "./lines";
import { findLine, findVariant, flavourVocabulary, sizeOf, splitTitle, tokens } from "./match";
import { fetchOneMg, type OneMgItem } from "./onemg";
import { parseGrams, parseUnits } from "./parse";
import {
  extractCertifications,
  extractHighlights,
  extractNutrition,
  lineName,
  lineSlug,
} from "./details";
import {
  fetchHealthKartBrand,
  fetchMuscleBlazeCategory,
  productUrl,
  type RawVariant,
} from "./sources";

const IMG_FALLBACK = null;

/** "MuscleBlaze Creatine CreAMP,  640 g  Watermelon Kool Aid " -> size + flavour */
function splitName(v: RawVariant) {
  const comma = v.nm.indexOf(",");
  const head = comma > 0 ? v.nm.slice(0, comma).trim() : v.nm.trim();
  const tail = comma > 0 ? v.nm.slice(comma + 1) : "";
  const tokens = tail.split(/\s{2,}|,/).map((t) => t.trim()).filter(Boolean);

  let size: string | null = null;
  let grams: number | null = null;
  let units: number | null = null;
  const rest: string[] = [];
  for (const t of tokens) {
    if (!size) {
      const u = parseUnits(t);
      const g = u ? null : parseGrams(t);
      if (u || g) {
        size = t;
        units = u;
        grams = g;
        continue;
      }
    }
    rest.push(t);
  }
  // Fall back to the attribute map (MuscleBlaze compresses these, e.g. "4.4lb").
  if (!size) {
    for (const val of Object.values(v.selAttr ?? {})) {
      const u = parseUnits(val);
      const g = u ? null : parseGrams(val);
      if (u || g) {
        size = val;
        units = u;
        grams = g;
        break;
      }
    }
  }
  return { head, size, grams, units, flavour: rest.join(", ") || null };
}

function toOffer(source: SourceId, v: RawVariant, now: Date): Offer {
  return {
    source,
    price: Number(v.offer_pr),
    mrp: Number(v.mrp),
    discount: Math.round(Number(v.discount) || 0),
    inStock: !v.oos,
    url: productUrl(source, v),
    scrapedAt: now,
  };
}

function baseProduct(v: RawVariant, category: CategorySlug, now: Date, brand?: Brand): Product {
  const { head, size, grams, units, flavour } = splitName(v);
  // MuscleBlaze's catalogue includes its sub-brands (e.g. bGREEN): keep their own name.
  const b = brand ?? brandByHkName(v.brName);
  const label = b?.label ?? v.brName;
  const product = v.spName ? v.spName.replace(b?.prefix ?? /^$/, "").trim() : head.replace(b?.prefix ?? /^$/, "").trim();
  const baseName = `${label} ${product}`.trim();
  const ln = lineName(baseName);
  return {
    _id: v.oldVarId,
    line: lineSlug(ln),
    lineName: ln,
    name: v.nm.replace(/\s+/g, " ").trim(),
    baseName,
    brand: label,
    brandId: b?.id ?? "muscleblaze",
    ...extractNutrition(v),
    certifications: extractCertifications(v),
    highlights: extractHighlights(v),
    pricePerKgProtein: null,
    category,
    subCategory: v.catName,
    image: v.m_img?.m_link ?? v.m_img?.o_link ?? IMG_FALLBACK,
    flavour,
    size,
    grams,
    units,
    rating: v.rating ? Math.round(Number(v.rating) * 100) / 100 : null,
    reviews: Number(v.nrvw) || 0,
    offers: [],
    bestPrice: 0,
    bestSource: "muscleblaze",
    mrp: Number(v.mrp),
    inStock: false,
    pricePerKg: null,
    pricePerUnit: null,
    valueScore: 0,
    updatedAt: now,
  };
}

function finalize(p: Product) {
  const live = p.offers.filter((o) => o.inStock);
  const pool = live.length ? live : p.offers;
  const best = pool.reduce((a, b) => (b.price < a.price ? b : a));
  p.bestPrice = best.price;
  p.bestSource = best.source;
  p.mrp = Math.max(...p.offers.map((o) => o.mrp));
  p.inStock = live.length > 0;
  p.pricePerKg = p.grams ? Math.round((p.bestPrice / p.grams) * 1000) : null;
  p.pricePerUnit = p.units ? Math.round((p.bestPrice / p.units) * 100) / 100 : null;
  p.pricePerKgProtein =
    p.pricePerKg != null && p.proteinPct ? Math.round(p.pricePerKg / (p.proteinPct / 100)) : null;
}

/**
 * Value score, per category: half "how cheap per kg / per unit vs. its peers",
 * half "how well rated" (Bayesian-averaged so 5★ from 3 reviews doesn't beat
 * 4.6★ from 20,000).
 */
function scoreCategory(items: Product[]) {
  if (!items.length) return;
  const rated = items.filter((p) => p.rating && p.reviews);
  const totalReviews = rated.reduce((s, p) => s + p.reviews, 0);
  const meanRating = totalReviews
    ? rated.reduce((s, p) => s + p.rating! * p.reviews, 0) / totalReviews
    : 4;
  const M = 50; // prior weight, in reviews

  // ₹/kg of protein, ₹/kg and ₹/tablet aren't comparable, so rank each measure
  // separately. Where the listing gives protein %, rank by the price of the
  // protein itself: a cheap tub that is 60% protein isn't cheap protein.
  const measure = (p: Product) =>
    p.pricePerKgProtein != null ? "protein" : p.pricePerKg != null ? "kg" : p.pricePerUnit != null ? "unit" : "pack";
  const metric = (p: Product) => p.pricePerKgProtein ?? p.pricePerKg ?? p.pricePerUnit ?? p.bestPrice;
  // Rank against in-stock peers only (you can't buy the out-of-stock ones),
  // and pull small groups toward the middle so 2 items don't score 0 and 1.
  const cheapness = (p: Product) => {
    const peers = items.filter((o) => o.inStock && measure(o) === measure(p) && o._id !== p._id);
    if (!peers.length) return 0.5;
    const raw = peers.filter((o) => metric(o) >= metric(p)).length / peers.length;
    const confidence = Math.min(1, peers.length / 5);
    return 0.5 + (raw - 0.5) * confidence;
  };
  // Unrated products shouldn't borrow the category average.
  const prior = Math.min(meanRating, 4);

  for (const p of items) {
    const cheap = cheapness(p);
    const bayes = ((p.rating ?? prior) * p.reviews + prior * M) / (p.reviews + M);
    const quality = Math.min(1, Math.max(0, (bayes - 3) / 2));
    p.valueScore = Math.round(100 * (0.5 * cheap + 0.5 * quality));
  }
}

export interface ScrapeResult {
  products: number;
  lines: number;
  bySource: Record<SourceId, number>;
  byBrand: Record<string, number>;
  byCategory: Record<string, number>;
  matchedOnBoth: number; // MuscleBlaze <-> HealthKart, by SKU
  matchedOneMg: number; // Tata 1mg listings matched to a known variant
  errors: string[];
  ms: number;
}

/** A 1mg listing that matched no known variant becomes its own product. */
function oneMgProduct(it: OneMgItem, now: Date, pool: Product[], flavours: string[]): Product {
  const { head, flavour } = splitTitle(it.name, it.brand.prefix, flavours);
  const size = sizeOf(it.size, it.name);
  const line = findLine({ head, flavour, ...size }, pool, it.brand.prefix);
  const ln = line?.lineName ?? lineName(`${it.brand.label} ${head}`);
  return {
    _id: `1mg-${it.id}`,
    line: line?.line ?? lineSlug(ln),
    lineName: ln,
    name: it.name,
    baseName: ln,
    brand: it.brand.label,
    brandId: it.brand.id,
    category: it.category,
    subCategory: it.category,
    image: it.image,
    flavour,
    // "750 gm Butter" -> "750 gm"; "60 capsules Bottle" -> "60 capsules"
    size:
      it.size?.match(/\d+(?:\.\d+)?\s*(?:lbs?|kg|gm|g|ml|l|tablets?|capsules?|softgels?|bars?|sachets?|gummies)\b/i)?.[0] ??
      it.size ??
      null,
    grams: size.grams,
    units: size.units,
    rating: it.rating,
    reviews: it.reviews,
    proteinPct: null,
    servings: null,
    servingSize: null,
    proteinPerServing: null,
    veg: null,
    certifications: [],
    highlights: [],
    offers: [],
    bestPrice: 0,
    bestSource: "onemg",
    mrp: it.mrp,
    inStock: false,
    pricePerKg: null,
    pricePerUnit: null,
    pricePerKgProtein: null,
    valueScore: 0,
    updatedAt: now,
  };
}

const oneMgOffer = (it: OneMgItem, now: Date): Offer => ({
  source: "onemg",
  price: it.price,
  mrp: it.mrp,
  discount: it.mrp > it.price ? Math.round(((it.mrp - it.price) / it.mrp) * 100) : 0,
  inStock: it.inStock,
  url: it.url,
  scrapedAt: now,
});

export async function runScrape(log: (m: string) => void = () => {}): Promise<ScrapeResult> {
  const t0 = Date.now();
  const now = new Date();
  const { products, runs, lines } = await collections();
  const run = await runs.insertOne({ startedAt: now, status: "running", step: "Starting" });
  // Every log line also becomes the run's current step, so the UI can show progress.
  let progress: Promise<unknown> = Promise.resolve();
  const say = (m: string) => {
    log(m);
    const step = m.replace(/\s{2,}/g, " ");
    progress = progress.then(() => runs.updateOne({ _id: run.insertedId }, { $set: { step } })).catch(() => {});
  };

  const errors: string[] = [];
  const bySku = new Map<string, Product>();
  const bySubCategory = new Map<string, CategorySlug>();
  const okCategories = new Set<CategorySlug>();
  const bySource = Object.fromEntries(SOURCE_IDS.map((s) => [s, 0])) as Record<SourceId, number>;
  let matched = 0;
  let matchedOneMg = 0;

  try {
    // 1) MuscleBlaze, category by category (gives us clean categorisation).
    // Broad categories (e.g. "Proteins" also lists protein bars) come first in
    // CATEGORIES, so walk it backwards: the most specific category claims a SKU.
    for (const cat of [...CATEGORIES].reverse()) {
      try {
        const variants = await fetchMuscleBlazeCategory(cat.navKey);
        say(`muscleblaze  ${cat.label.padEnd(16)} ${variants.length}`);
        for (const v of variants) {
          if (!v.oldVarId || !v.offer_pr) continue;
          bySubCategory.set(v.catName, bySubCategory.get(v.catName) ?? cat.slug);
          if (bySku.has(v.oldVarId)) continue;
          const p = baseProduct(v, cat.slug, now);
          p.offers.push(toOffer("muscleblaze", v, now));
          bySku.set(v.oldVarId, p);
          bySource.muscleblaze++;
        }
        okCategories.add(cat.slug);
      } catch (e) {
        errors.push(`muscleblaze/${cat.slug}: ${(e as Error).message}`);
        say(`muscleblaze  ${cat.label} FAILED: ${(e as Error).message}`);
      }
    }

    // 2) HealthKart, brand by brand. Same SKU codes as MuscleBlaze, so MuscleBlaze
    // products match exactly; other brands are filed by HealthKart's category name.
    for (const brand of BRANDS) {
      try {
        const variants = await fetchHealthKartBrand(brand.hkQuery, brand.hk);
        let added = 0;
        for (const v of variants) {
          if (!v.oldVarId || !v.offer_pr) continue;
          const offer = toOffer("healthkart", v, now);
          const existing = bySku.get(v.oldVarId);
          if (existing) {
            if (!existing.offers.some((o) => o.source === "healthkart")) {
              existing.offers.push(offer);
              matched++;
              bySource.healthkart++;
            }
            continue;
          }
          const cat =
            (brand.id === "muscleblaze" ? bySubCategory.get(v.catName) : undefined) ?? categoryFromHk(v.catName ?? "");
          if (!cat) continue; // not a supplement category we track
          const p = baseProduct(v, cat, now, brand);
          p.offers.push(offer);
          bySku.set(v.oldVarId, p);
          bySource.healthkart++;
          added++;
        }
        say(`healthkart   ${brand.label.padEnd(20)} ${variants.length} listings, ${added} new`);
      } catch (e) {
        errors.push(`healthkart/${brand.id}: ${(e as Error).message}`);
        say(`healthkart   ${brand.label} FAILED: ${(e as Error).message}`);
      }
    }

    // 3) Tata 1mg: no shared SKU codes, so match by brand, size, name and flavour.
    try {
      const { items, errors: oneMgErrors } = await fetchOneMg(say);
      errors.push(...oneMgErrors);
      const byBrand = new Map<string, Product[]>();
      for (const p of bySku.values()) {
        const list = byBrand.get(p.brandId);
        if (list) list.push(p);
        else byBrand.set(p.brandId, [p]);
      }
      const flavours = flavourVocabulary([...bySku.values()]);
      // Cheapest first, so if two 1mg listings fit one variant the cheaper wins.
      for (const it of [...items].sort((a, b) => a.price - b.price)) {
        const pool = byBrand.get(it.brand.id) ?? [];
        const { head, flavour } = splitTitle(it.name, it.brand.prefix, flavours);
        const v = findVariant({ head, flavour, ...sizeOf(it.size, it.name) }, pool, it.brand.prefix);
        // Same product, same pack, wildly different price? Probably a multi-pack or
        // a different product with a similar name: don't put it side by side.
        const known = v ? Math.min(...v.offers.map((o) => o.price)) : 0;
        const plausible = v && Math.abs(it.price - known) / known <= 0.35;
        if (v && plausible && !v.offers.some((o) => o.source === "onemg")) {
          v.offers.push(oneMgOffer(it, now));
          matchedOneMg++;
        } else {
          if (tokens(head).size < 2) continue; // no product name we can trust
          const p = oneMgProduct(it, now, pool, flavours);
          if (!p.grams && !p.units) continue; // can't compare a pack we can't size
          p.offers.push(oneMgOffer(it, now));
          bySku.set(p._id, p);
          pool.push(p);
          byBrand.set(it.brand.id, pool);
        }
        bySource.onemg++;
      }
      say(`1mg          ${items.length} listings, ${matchedOneMg} matched to known products`);
    } catch (e) {
      errors.push(`onemg: ${(e as Error).message}`);
      say(`1mg FAILED: ${(e as Error).message}`);
    }

    // 4) Derive best price, unit prices, value score.
    say("Scoring");
    const all = [...bySku.values()];
    all.forEach(finalize);
    const byCategory: Record<string, number> = {};
    for (const cat of CATEGORIES) {
      const items = all.filter((p) => p.category === cat.slug);
      byCategory[cat.slug] = items.length;
      scoreCategory(items);
    }
    const byBrandCount: Record<string, number> = {};
    for (const p of all) byBrandCount[p.brand] = (byBrandCount[p.brand] ?? 0) + 1;

    // 5) Save. Remove products that vanished from categories we scraped successfully.
    say("Saving");
    if (all.length) {
      await products.bulkWrite(
        all.map((p) => ({ replaceOne: { filter: { _id: p._id }, replacement: p, upsert: true } })),
      );
    }
    await products.deleteMany({ updatedAt: { $lt: now }, category: { $in: [...okCategories] } });
    await products.createIndexes([
      { key: { category: 1, valueScore: -1 } },
      { key: { line: 1 } },
      { key: { brandId: 1 } },
      { key: { bestPrice: 1 } },
    ]);

    // 6) Group variants into product lines: one entry per product, all sizes inside.
    const builtLines = buildLines(all, now);
    if (builtLines.length) {
      await lines.bulkWrite(
        builtLines.map((l) => ({ replaceOne: { filter: { _id: l._id }, replacement: l, upsert: true } })),
      );
    }
    await lines.deleteMany({ updatedAt: { $lt: now }, category: { $in: [...okCategories] } });
    await lines.createIndexes([
      { key: { category: 1, valueScore: -1 } },
      { key: { brandId: 1 } },
      { key: { minPrice: 1 } },
    ]);
    say(`lines        ${builtLines.length} products from ${all.length} variants`);

    await progress; // let the last progress note land before the final status
    const result: ScrapeResult = {
      products: all.length,
      lines: builtLines.length,
      bySource,
      byBrand: byBrandCount,
      byCategory,
      matchedOnBoth: matched,
      matchedOneMg,
      errors,
      ms: Date.now() - t0,
    };
    await runs.updateOne(
      { _id: run.insertedId },
      {
        $set: {
          finishedAt: new Date(),
          status: all.length ? "ok" : "error",
          step: "Done",
          counts: { products: all.length, lines: builtLines.length, matchedOnBoth: matched, matchedOneMg, ...bySource },
          errors,
        },
      },
    );
    return result;
  } catch (e) {
    await progress;
    await runs.updateOne(
      { _id: run.insertedId },
      { $set: { finishedAt: new Date(), status: "error", step: "Failed", errors: [...errors, (e as Error).message] } },
    );
    throw e;
  }
}
