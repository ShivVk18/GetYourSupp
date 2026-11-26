// Both MuscleBlaze and HealthKart run on the same HealthKart commerce backend.
// Their storefronts call a public JSON listing API; we call the same endpoints.
//   MuscleBlaze  -> store id 9, category listing  /api/catalog/results/<navKey>
//   HealthKart   -> store id 1, search listing    /api/search/v2/results?txtQ=
// Variants carry a shared SKU code (`oldVarId`) so we can match the same
// product across both stores exactly.

import { SOURCES, type SourceId } from "../categories";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const PER_PAGE = 100;
const MAX_PAGES = 20;
const DELAY_MS = 400; // be polite

export interface RawVariant {
  id: number;
  oldVarId: string;
  nm: string;
  spName?: string;
  brName: string;
  catName: string;
  offer_pr: number;
  mrp: number;
  discount: number;
  rating: number | null;
  nrvw: number | null;
  oos: boolean;
  m_img?: { m_link?: string; o_link?: string } | null;
  urlFragment: string;
  navKey: string;
  selAttr?: Record<string, string>;
  tags?: { tagType?: string; tagLst?: string[] }[];
  kp1?: string | null;
  kp2?: string | null;
  kp3?: string | null;
  kp4?: string | null;
  kp5?: string | null;
  hghAttr?: { dis_nm: string; unt?: string | null; values?: { val?: string }[] }[];
  grps?: { dis_nm?: string; values?: { dis_nm: string; val?: string }[] }[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json", "Accept-Language": "en-IN" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  const body = await res.json();
  if (body?.results?.exception) {
    throw new Error(`API error for ${url}: ${(body.results.msgs ?? []).join(", ")}`);
  }
  return body.results as { variants?: RawVariant[]; total_variants?: number };
}

/** Walk pages until we've seen everything (the API's page sizes are uneven, so dedupe by id). */
async function paginate(buildUrl: (page: number) => string): Promise<RawVariant[]> {
  const seen = new Map<number, RawVariant>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const r = await getJson(buildUrl(page));
    const batch = r.variants ?? [];
    const before = seen.size;
    for (const v of batch) seen.set(v.id, v);
    const total = r.total_variants;
    if (!batch.length || seen.size === before) break;
    if (total != null && seen.size >= total) break;
    if (total == null && batch.length < PER_PAGE) break;
    await sleep(DELAY_MS);
  }
  return [...seen.values()];
}

export function productUrl(source: SourceId, v: RawVariant) {
  return `${SOURCES[source].origin}/sv${v.urlFragment}?navKey=${v.navKey}`;
}

export function fetchMuscleBlazeCategory(navKey: string) {
  const base = SOURCES.muscleblaze.origin;
  return paginate(
    (p) => `${base}/api/catalog/results/${navKey}?pageNo=${p}&perPage=${PER_PAGE}&plt=1&st=9`,
  );
}

export async function fetchHealthKartBrand(query = "muscleblaze", brand = "MuscleBlaze") {
  const base = SOURCES.healthkart.origin;
  const all = await paginate(
    (p) =>
      `${base}/api/search/v2/results?txtQ=${encodeURIComponent(query)}&pageNo=${p}&perPage=${PER_PAGE}&plt=1&st=1`,
  );
  return all.filter((v) => v.brName === brand);
}
