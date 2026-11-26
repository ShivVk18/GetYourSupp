// Matching listings from stores that don't share HealthKart's SKU codes (Tata 1mg)
// to products we already know. Deliberately strict: a wrong match shows a wrong
// price, a missed match only shows one fewer store.
//
//   same brand  AND  same pack size (within 3%)
//   AND >= 75% of our product name appears in the listing, >= 50% the other way
//   AND (flavours overlap >= 50%, or neither side names a flavour)
//
// Listings that don't match a variant can still join the right product line
// by the same name test, as an extra size or flavour.

import type { Product } from "../types";
import { parseGrams, parseUnits } from "./parse";

const STOP = new Set([
  "with", "for", "and", "the", "of", "in", "a", "powder", "supplement", "nutrition", "flavour", "flavor",
  "pack", "jar", "pouch", "tub", "bottle", "no", "added", "sugar", "muscle", "muscles", "recovery", "support",
  "gm", "g", "free", "gluten", "glutan", "soy", "soya", "adults", "lean", "growth", "strength", "per", "scoop",
  "serving", "made", "india", "formula", "blend", "boost", "faster", "better",
]);

/** "25g Protein per Scoop", "Sugar Free", "Gluten & Soy Free": selling points, not the product's name. */
const MARKETING = [
  /\b\d+(?:\.\d+)?\s*g(?:m)?\s+protein(?:\s+per\s+(?:scoop|serving))?/gi,
  /\b(?:sugar|gluten|glutan|soy|soya)(?:\s*(?:&|and|,)\s*(?:sugar|gluten|glutan|soy|soya))*\s+free\b/gi,
  /\bno\s+added\s+sugar\b/gi,
  /\bfor\s+adults\b/gi,
];

/** Flavour names we already know (from HealthKart and MuscleBlaze listings), longest first. */
export function flavourVocabulary(products: { flavour: string | null }[]) {
  const set = new Set<string>();
  for (const p of products) {
    const f = p.flavour?.split(",")[0]?.trim();
    if (f && f.length >= 4 && f.length <= 40 && !/\d/.test(f)) set.add(f.toLowerCase());
  }
  return [...set].sort((a, b) => b.length - a.length);
}

/**
 * Drop the brand from the front of a name, including a bracketed repeat:
 * "ON (Optimum Nutrition) Performance Whey" -> "Performance Whey".
 */
export function stripBrand(name: string, brandPrefix: RegExp, label = "") {
  let s = name.trim().replace(brandPrefix, "").trim();
  s = s.replace(/^\(([^)]*)\)\s*/, (m, inner: string) =>
    brandPrefix.test(inner.trim()) || inner.trim().toLowerCase() === label.toLowerCase() ? "" : m,
  );
  return s.trim();
}

/** "ON Gold Standard 100% Whey Protein | For Muscle Recovery | Flavour Powder Double Rich Chocolate" */
export function splitTitle(title: string, brandPrefix: RegExp, knownFlavours: string[] = []) {
  const parts = title.split("|").map((s) => s.trim()).filter(Boolean);
  let flavour: string | null = null;
  for (const p of parts) {
    const m = p.match(/flavou?r(?:ed)?\s*(?:powder|tablets?|capsules?)?\s*[:-]?\s*(.+)$/i);
    if (m && m[1].length < 50) flavour = m[1].trim();
  }
  const clean = (seg: string) => {
    let h = seg;
    const inline = h.match(/^(.*?)\s*\bflavou?r\b\s*(.*)$/i);
    if (inline) {
      h = inline[1];
      if (inline[2]) flavour ??= inline[2];
    }
    for (const re of MARKETING) h = h.replace(re, " ");
    // No "Flavour" label: look for a flavour we already know inside the title.
    if (!flavour) {
      const lower = h.toLowerCase();
      const hit = knownFlavours.find((f) => new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lower));
      if (hit) {
        const at = lower.lastIndexOf(hit);
        flavour = h.slice(at, at + hit.length);
        h = `${h.slice(0, at)} ${h.slice(at + hit.length)}`;
      }
    }
    return stripBrand(h, brandPrefix)
      .replace(/\(\s*on\s*\)/i, "")
      .replace(/\b\d+(?:\.\d+)?\s*(lbs?|kg|g|gm|ml|l|servings?|scoops?)\b/gi, "")
      .replace(/^[,\s-]+|[,\s-]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
  };
  // The name is usually the first "|" segment, but some listings open with just
  // the brand or a flavour ("MuscleBlaze Green Apple | BCAA Pro ..."): keep
  // reading segments until there's a real product name.
  let head = "";
  for (const seg of parts.length ? parts : [title]) {
    if (/^\s*flavou?r\b/i.test(seg)) continue;
    head = `${head} ${clean(seg)}`.trim();
    if (tokens(head).size >= 2) break;
  }
  return { head, flavour };
}

export function tokens(s: string | null | undefined) {
  return new Set(
    (s ?? "")
      .toLowerCase()
      .replace(/100%/g, "100")
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((t) => t.length > 1 && !STOP.has(t)),
  );
}

/** Share of a's words that also appear in b (one-way). */
export function coverage(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const t of a) if (b.has(t)) n++;
  return n / a.size;
}

/**
 * Names agree when nearly all of our product name appears in the listing, and the
 * listing's name (marketing words already dropped) is mostly ours too, so
 * "Whey" doesn't swallow "Whey Gold Isolate".
 */
function nameScore(ours: Set<string>, theirs: Set<string>) {
  const a = coverage(ours, theirs);
  const b = coverage(theirs, ours);
  return a >= 0.75 && b >= 0.5 ? (a + b) / 2 : 0;
}

const sameSize = (
  a: { grams: number | null; units: number | null },
  b: { grams: number | null; units: number | null },
) =>
  (a.grams != null && b.grams != null && Math.abs(a.grams - b.grams) / Math.max(a.grams, b.grams) <= 0.03) ||
  (a.units != null && b.units != null && a.units === b.units);

export function sizeOf(...texts: (string | null | undefined)[]) {
  for (const t of texts) {
    if (!t) continue;
    const units = parseUnits(t);
    if (units) return { grams: null, units };
    const grams = parseGrams(t);
    if (grams) return { grams, units: null };
  }
  return { grams: null, units: null };
}

/** Product name without the brand, for comparing. */
const productTokens = (p: Product, brandPrefix: RegExp) =>
  tokens(p.lineName.replace(new RegExp(`^${p.brand}\\s*`, "i"), "").replace(brandPrefix, ""));

export interface Candidate {
  head: string;
  flavour: string | null;
  grams: number | null;
  units: number | null;
}

export function findVariant(c: Candidate, pool: Product[], brandPrefix: RegExp): Product | null {
  const name = tokens(c.head);
  const flav = tokens(c.flavour);
  let best: { p: Product; score: number } | null = null;
  for (const p of pool) {
    if (!sameSize(c, p)) continue;
    const ns = nameScore(productTokens(p, brandPrefix), name);
    if (!ns) continue;
    const pf = tokens(p.flavour);
    let flavScore: number;
    if (flav.size && pf.size) {
      flavScore = Math.max(coverage(flav, pf), coverage(pf, flav));
      if (flavScore < 0.5) continue;
    } else if (!flav.size && !pf.size) flavScore = 0.5;
    else continue; // one side names a flavour, the other doesn't: too ambiguous
    const score = ns + flavScore;
    if (!best || score > best.score) best = { p, score };
  }
  return best?.p ?? null;
}

/** The product line a listing belongs to, even if its size or flavour is new to us. */
export function findLine(c: Candidate, pool: Product[], brandPrefix: RegExp) {
  const name = tokens(c.head);
  let best: { line: string; lineName: string; score: number } | null = null;
  for (const p of pool) {
    const score = nameScore(productTokens(p, brandPrefix), name);
    if (score && (!best || score > best.score)) best = { line: p.line, lineName: p.lineName, score };
  }
  return best;
}
