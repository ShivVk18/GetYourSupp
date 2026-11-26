const LB_TO_G = 453.592;

/** Pull a net weight in grams out of strings like "4.4 lb", "0.750 kg", "640 g", "450 ml". */
export function parseGrams(s: string): number | null {
  const m = s.match(/(\d+(?:\.\d+)?)\s*(lbs?|kg|g|gm|ml|l)\b/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  switch (m[2].toLowerCase()) {
    case "lb":
    case "lbs":
      return Math.round(n * LB_TO_G);
    case "kg":
    case "l":
      return Math.round(n * 1000);
    default:
      return Math.round(n); // g, gm, ml (≈ g for drinks)
  }
}

/** Pull a count out of "60 tablet(s)", "90 capsules", "6 bar(s)", "12 Piece(s)/Pack", "15 sachets/pack". */
export function parseUnits(s: string): number | null {
  const m = s.match(
    /(\d+)\s*(?:chewable\s+)?(tablets?|tablet\(s\)|capsules?|softgels?|gumm(?:y|ies)|bars?|bar\(s\)|piece\(s\)|pieces?|sachets?)/i,
  );
  return m ? parseInt(m[1], 10) : null;
}

/** Look through every attribute value (then the name) for a size. */
export function parseSize(attrs: Record<string, string> | undefined, name: string) {
  const values = Object.values(attrs ?? {});
  for (const v of [...values, name]) {
    const units = parseUnits(v);
    if (units) return { size: v.trim(), grams: null, units };
    const grams = parseGrams(v);
    if (grams) return { size: v.trim(), grams, units: null };
  }
  return { size: null, grams: null, units: null };
}

export function parseFlavour(attrs: Record<string, string> | undefined): string | null {
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (/fl(a)?v/i.test(k) && v) return v;
  }
  return null;
}
