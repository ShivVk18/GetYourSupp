import { BRANDS } from "./categories";

const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inrFmt2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** ₹1,799 */
export const inr = (n: number) => `₹${inrFmt.format(n)}`;
/** ₹14.97 for small unit prices, ₹2,811 otherwise */
export const inrUnit = (n: number) => `₹${(n < 100 ? inrFmt2 : inrFmt).format(n)}`;
export const count = (n: number) => inrFmt.format(n);

export function unitPriceLabel(p: { pricePerKg: number | null; pricePerUnit: number | null; units?: number | null; size?: string | null }) {
  if (p.pricePerKg != null) return { value: inrUnit(p.pricePerKg), unit: "/kg" };
  if (p.pricePerUnit != null) {
    const noun = /bar/i.test(p.size ?? "") ? "/bar" : /sachet/i.test(p.size ?? "") ? "/sachet" : "/serving";
    return { value: inrUnit(p.pricePerUnit), unit: /tablet|capsule|softgel|gumm/i.test(p.size ?? "") ? "/pill" : noun };
  }
  return null;
}

export function timeAgo(d: Date | string | null) {
  if (!d) return "never";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

/** "MuscleBlaze Biozyme Performance Whey" -> "Biozyme Performance Whey"; same for every tracked brand. */
export const shortName = (s: string) => {
  const b = BRANDS.find((x) => s.toLowerCase().startsWith(`${x.label.toLowerCase()} `));
  return b ? s.slice(b.label.length + 1) : s;
};

/** Best price per kg of protein, else per kg, else per unit. */
export function bestUnit(l: { bestPricePerKgProtein: number | null; bestPricePerKg: number | null; bestPricePerUnit: number | null }) {
  if (l.bestPricePerKgProtein != null) return { value: inrUnit(l.bestPricePerKgProtein), unit: "/kg protein" };
  if (l.bestPricePerKg != null) return { value: inrUnit(l.bestPricePerKg), unit: "/kg" };
  if (l.bestPricePerUnit != null) return { value: inrUnit(l.bestPricePerUnit), unit: " each" };
  return null;
}
