// Categories we track. `navKey` is MuscleBlaze's category id (CL-xxxx).
// Order is display order, broad -> specific. A product listed under several
// categories is filed under the most specific (last) one.
export const CATEGORIES = [
  { slug: "protein", label: "Whey & Protein", navKey: "CL-1703", unit: "kg" },
  { slug: "gainer", label: "Mass Gainers", navKey: "CL-1708", unit: "kg" },
  { slug: "creatine", label: "Creatine", navKey: "CL-5714", unit: "kg" },
  { slug: "pre-workout", label: "Pre-Workout", navKey: "CL-5710", unit: "kg" },
  { slug: "bcaa", label: "BCAA & EAA", navKey: "CL-5712", unit: "kg" },
  { slug: "electrolytes", label: "Electrolytes", navKey: "CL-5716", unit: "kg" },
  { slug: "peanut-butter", label: "Peanut Butter", navKey: "CL-5720", unit: "kg" },
  { slug: "protein-bars", label: "Protein Bars", navKey: "CL-5722", unit: "unit" },
  { slug: "oats", label: "Oats & Muesli", navKey: "CL-5718", unit: "kg" },
  { slug: "fish-oil", label: "Fish Oil", navKey: "CL-5740", unit: "unit" },
  { slug: "multivitamin", label: "Multivitamins", navKey: "CL-5738", unit: "unit" },
  { slug: "fat-loss", label: "Fat Loss", navKey: "CL-5762", unit: "unit" },
  { slug: "speciality", label: "Speciality", navKey: "CL-5760", unit: "unit" },
  { slug: "ayurveda", label: "Ayurveda", navKey: "CL-5911", unit: "unit" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const SOURCES = {
  muscleblaze: { label: "MuscleBlaze", origin: "https://www.muscleblaze.com" },
  healthkart: { label: "HealthKart", origin: "https://www.healthkart.com" },
  onemg: { label: "Tata 1mg", origin: "https://www.1mg.com" },
} as const;

export type SourceId = keyof typeof SOURCES;
export const SOURCE_IDS = Object.keys(SOURCES) as SourceId[];

/**
 * Brands we track.
 *   hk     - the brand name on HealthKart listings (`brName`)
 *   hkQuery- what to search HealthKart for
 *   onemg  - matches the brand's name in Tata 1mg's brand filter
 *   prefix - how listings start their names, stripped to get the product name
 */
export const BRANDS = [
  { id: "muscleblaze", label: "MuscleBlaze", hk: "MuscleBlaze", hkQuery: "muscleblaze", onemg: /^muscleblaze$/i, prefix: /^muscleblaze\b/i },
  { id: "optimum-nutrition", label: "Optimum Nutrition", hk: "ON", hkQuery: "optimum nutrition", onemg: /^optimum nutrition/i, prefix: /^(optimum nutrition\s*(\(on\))?|on)\b/i },
  { id: "myprotein", label: "Myprotein", hk: "Myprotein", hkQuery: "myprotein", onemg: /^myprotein/i, prefix: /^myprotein\b/i },
  { id: "avvatar", label: "Avvatar", hk: "Avvatar", hkQuery: "avvatar", onemg: /^avvatar/i, prefix: /^avvatar\b/i },
  { id: "as-it-is", label: "AS-IT-IS Nutrition", hk: "AS-IT-IS Nutrition", hkQuery: "as-it-is", onemg: /^as-?it-?is/i, prefix: /^as-?it-?is(\s+nutrition)?\b/i },
  { id: "nakpro", label: "Nakpro", hk: "Nakpro", hkQuery: "nakpro", onemg: /^nakpro/i, prefix: /^nakpro(\s+nutrition)?\b/i },
  { id: "dymatize", label: "Dymatize", hk: "Dymatize", hkQuery: "dymatize", onemg: /^dymatize/i, prefix: /^dymatize(\s+nutrition)?\b/i },
  { id: "gnc", label: "GNC", hk: "GNC", hkQuery: "gnc", onemg: /^gnc$/i, prefix: /^gnc\b/i },
  { id: "muscletech", label: "MuscleTech", hk: "MuscleTech", hkQuery: "muscletech", onemg: /^muscletech/i, prefix: /^muscletech\b/i },
  { id: "labrada", label: "Labrada", hk: "Labrada", hkQuery: "labrada", onemg: /^labrada/i, prefix: /^labrada\b/i },
  { id: "ultimate-nutrition", label: "Ultimate Nutrition", hk: "Ultimate Nutrition", hkQuery: "ultimate nutrition", onemg: /^ultimate nutrition/i, prefix: /^ultimate nutrition\b/i },
  { id: "nutrabay", label: "Nutrabay", hk: "Nutrabay", hkQuery: "nutrabay", onemg: /^nutrabay/i, prefix: /^nutrabay\b/i },
  { id: "truebasics", label: "TrueBasics", hk: "TrueBasics", hkQuery: "truebasics", onemg: /^truebasics/i, prefix: /^truebasics\b/i },
  { id: "the-whole-truth", label: "The Whole Truth", hk: "The Whole Truth", hkQuery: "the whole truth", onemg: /^the whole truth/i, prefix: /^the whole truth\b/i },
  { id: "fast-and-up", label: "Fast&Up", hk: "Fast & Up", hkQuery: "fast&up", onemg: /^fast\s*&\s*up/i, prefix: /^fast\s*&\s*up\b/i },
  { id: "wellcore", label: "Wellcore", hk: "Wellcore", hkQuery: "wellcore", onemg: /^wellcore/i, prefix: /^wellcore\b/i },
] as const;

export type BrandId = (typeof BRANDS)[number]["id"];
export type Brand = (typeof BRANDS)[number];

export const brandById = (id: string) => BRANDS.find((b) => b.id === id);
export const brandByHkName = (name: string) => BRANDS.find((b) => b.hk.toLowerCase() === name.toLowerCase());

/** HealthKart's category names -> our categories, for brands MuscleBlaze's own catalogue doesn't cover. */
export const HK_CATEGORY_RULES: [RegExp, CategorySlug][] = [
  [/gainer/i, "gainer"],
  [/whey|plant protein|soy protein|casein|yeast protein|egg protein|protein blend|^protein/i, "protein"],
  [/creatine/i, "creatine"],
  [/pre-?workout|citrulline|beta alanine|nitric/i, "pre-workout"],
  [/bcaa|amino|eaa|glutamine/i, "bcaa"],
  [/electrolyte|energy drink|hydration/i, "electrolytes"],
  [/peanut|nut butter/i, "peanut-butter"],
  [/bar|cookie/i, "protein-bars"],
  [/oats|muesli|granola|cereal/i, "oats"],
  [/omega|fish oil|krill/i, "fish-oil"],
  [/multivitamin/i, "multivitamin"],
  [/carnitine|fat burner|\bcla\b|apple cider/i, "fat-loss"],
  [/ashwagandha|shilajit|ginseng|testosterone|milk thistle|ayurved|gokshura/i, "ayurveda"],
  [/collagen|magnesium|zinc|calcium|vitamin|glucosamine|melatonin|arginine|glutathione|biotin/i, "speciality"],
];
export const HK_SKIP = /bottle|shaker|apparel|t-?shirt|gym bag|accessor/i;

export function categoryFromHk(catName: string): CategorySlug | null {
  const name = catName.split("|")[0].trim();
  if (HK_SKIP.test(name)) return null;
  for (const [re, slug] of HK_CATEGORY_RULES) if (re.test(name)) return slug;
  return null;
}

/** Tata 1mg category pages we read, and which of our categories they fill. */
export const ONEMG_CATEGORIES: { slug: CategorySlug; path: string }[] = [
  { slug: "protein", path: "/categories/fitness-health/whey-protein-98" },
  { slug: "protein", path: "/categories/fitness-health/plant-protein-1012" },
  { slug: "protein", path: "/categories/fitness-health/yeast-protein-4819" },
  { slug: "gainer", path: "/categories/fitness-health/mass-gainers-159" },
  { slug: "creatine", path: "/categories/fitness-health/creatine-688" },
  { slug: "bcaa", path: "/categories/fitness-health/bcaas-eaas-684" },
  { slug: "bcaa", path: "/categories/fitness-health/glutamine-687" },
  { slug: "electrolytes", path: "/categories/vitamins-nutrition/electrolyte-blends-4103" },
  { slug: "peanut-butter", path: "/categories/healthy-snacks/peanut-butter-450" },
  { slug: "protein-bars", path: "/categories/fitness-health/protein-energy-bars-3091" },
  { slug: "oats", path: "/categories/fitness-health/oats-3090" },
  { slug: "oats", path: "/categories/fitness-health/muesli-cereals-3108" },
  { slug: "fish-oil", path: "/categories/vitamins-nutrition/omega-fish-oil-dha/fish-oil-692" },
  { slug: "multivitamin", path: "/categories/vitamins-nutrition/multivitamins-4087" },
  { slug: "fat-loss", path: "/categories/fitness-health/fat-burners-505" },
  { slug: "fat-loss", path: "/categories/vitamins-nutrition/carnitine-686" },
];
