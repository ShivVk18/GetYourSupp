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
} as const;

export type SourceId = keyof typeof SOURCES;
