import type { Certification, CertificationId } from "../types";
import type { RawVariant } from "./sources";

/**
 * Certifications and third-party testing, as the brand states them on its own
 * listing (product tags and key-point bullets). We record the claim and the
 * sentence it came from; we do not verify it with the certifier.
 */
const CERTS: { id: CertificationId; label: string; body: string; tag?: RegExp; text: RegExp }[] = [
  { id: "labdoor", label: "Labdoor", body: "Labdoor, USA", tag: /^labdoor$/i, text: /labdoor/i },
  { id: "informed-choice", label: "Informed Choice", body: "LGC Informed Choice, UK", tag: /^informed/i, text: /informed[- ](choice|sport)/i },
  { id: "trustified", label: "Trustified", body: "Trustified, India", tag: /^trustified/i, text: /trustified/i },
  { id: "nabl", label: "NABL lab tested", body: "NABL-accredited lab, India", text: /\bNABL\b/ },
  { id: "sgs", label: "SGS tested", body: "SGS", tag: /^sgs$/i, text: /\bSGS\b/ },
  { id: "gmp", label: "GMP", body: "Good Manufacturing Practice", text: /\bGMP\b/ },
];

function keyPoints(v: RawVariant): string[] {
  return [v.kp1, v.kp2, v.kp3, v.kp4, v.kp5]
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .map((s) => s.replace(/\s+/g, " ").trim());
}

/** The sentence of a key point that mentions the certifier. */
function sentenceWith(text: string, re: RegExp) {
  const sentences = text.split(/(?<=[.!?])\s+/);
  return (sentences.find((s) => re.test(s)) ?? text).slice(0, 280);
}

export function extractCertifications(v: RawVariant): Certification[] {
  const tags = (v.tags ?? []).flatMap((t) => t.tagLst ?? []);
  const points = keyPoints(v);
  const out: Certification[] = [];
  for (const c of CERTS) {
    const point = points.find((p) => c.text.test(p));
    const tagged = c.tag ? tags.some((t) => c.tag!.test(t)) : false;
    if (!point && !tagged) continue;
    const level = c.id === "trustified" && point && /trustified\s+gold/i.test(point) ? "Gold" : null;
    out.push({
      id: c.id,
      label: level ? `${c.label} ${level}` : c.label,
      body: c.body,
      evidence: point ? sentenceWith(point, c.text) : "Listed as a product tag on the store page.",
    });
  }
  return out;
}

export function extractHighlights(v: RawVariant): string[] {
  return keyPoints(v);
}

/** Protein %, servings and veg status from the listing's attributes. */
export function extractNutrition(v: RawVariant) {
  const attrs = new Map<string, string>();
  for (const h of v.hghAttr ?? []) {
    const val = h.values?.[0]?.val;
    if (val) attrs.set(h.dis_nm, val);
  }
  for (const g of v.grps ?? []) {
    for (const x of g.values ?? []) if (x.val && !attrs.has(x.dis_nm)) attrs.set(x.dis_nm, x.val);
  }
  const num = (s?: string) => {
    const m = s?.match(/\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  };
  const proteinPct = num(attrs.get("Protein % per Serving"));
  const veg = attrs.get("Vegetarian/Non-Vegetarian");
  return {
    proteinPct: proteinPct && proteinPct > 0 && proteinPct <= 100 ? proteinPct : null,
    servings: num(attrs.get("Number of Servings")),
    servingSize: attrs.get("Serving Size") ?? null,
    proteinPerServing: attrs.get("Protein per Serving") ?? attrs.get("Protein") ?? null,
    veg: veg ? /^veg/i.test(veg) : null,
  };
}

/**
 * One product line = one product in every size and flavour.
 * "MuscleBlaze Biozyme Performance Whey Protein Powder (Old MRP)" and
 * "MuscleBlaze Biozyme Performance Whey" are the same line.
 */
export function lineName(baseName: string) {
  let n = baseName
    .replace(/\((old|new)\s+mrp\)/gi, "")
    .replace(/[®™]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // Store-side relisting suffixes: "Instant Oats OP", "Super Gainer XXL OP Old",
  // "Raw Whey Protein Powders", "CreaPRO ... Powder from Germany".
  // "(Pack of 2)" is kept: it is a different pack, not the same product.
  let prev = "";
  while (prev !== n) {
    prev = n;
    n = n.replace(/\s+(op|old|powders|powder from germany)$/i, "").trim();
  }
  // "... Whey Protein Powder" -> "... Whey", but "Beginner's Protein Powder" -> "Beginner's Protein"
  const stripped = n.replace(/\s+protein\s+powder$/i, "");
  n = /(whey|isolate|zero|concentrate|casein)$/i.test(stripped) ? stripped : n.replace(/\s+powder$/i, "");
  return n;
}

export function lineSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
