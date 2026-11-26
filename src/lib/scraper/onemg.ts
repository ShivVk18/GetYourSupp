// Tata 1mg: category pages embed their product grid in `window.__INITIAL_STATE__`.
// robots.txt allows /categories (only /search is disallowed). We read each
// category once to learn the exact brand names, then ask for all our brands at
// once (`brand=A,B,C`) in up to four sort orders, 20 products each. That
// covers every product of our brands in most categories with a handful of
// polite requests; when a category has more, the cheapest and dearest are
// covered and the run logs the gap.

import { BRANDS, ONEMG_CATEGORIES, SOURCES, type Brand, type CategorySlug } from "../categories";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const DELAY_MS = 1200;
const SORTS = ["price_low", "price_high", "rating", "discount"] as const;
const PAGE = 20; // products per category page
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface OneMgItem {
  id: string;
  name: string; // full listing title
  size: string | null; // "2 lb Powder"
  price: number;
  mrp: number;
  inStock: boolean;
  rating: number | null;
  reviews: number;
  url: string;
  image: string | null;
  brand: Brand;
  category: CategorySlug;
}

/** Pull the JSON object assigned to window.__INITIAL_STATE__ out of the page. */
function initialState(html: string): Record<string, unknown> | null {
  const at = html.indexOf("window.__INITIAL_STATE__");
  if (at < 0) return null;
  const start = html.indexOf("{", at);
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  return null;
}

interface PageData {
  widgets?: { type?: string; data?: unknown[] }[];
  filterData?: { values?: { name: string; filters?: { value: string; count?: number | null }[] }[] };
  meta?: { total_record_count?: number };
}

async function getPage(path: string, params: Record<string, string> = {}): Promise<PageData> {
  // Not URLSearchParams: it writes "(" as %28, and 1mg doesn't match
  // "Optimum Nutrition (ON)" that way. encodeURIComponent leaves ( ) as they are.
  const qs = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  const url = `${SOURCES.onemg.origin}${path}${qs ? `?${qs}` : ""}`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "en-IN" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const state = initialState(await res.text()) as { categoryPageReducer?: { data?: PageData } } | null;
  const data = state?.categoryPageReducer?.data;
  if (!data) throw new Error(`No product data on ${url} (page layout changed or request was challenged)`);
  return data;
}

const rupees = (s: unknown) => {
  const m = String(s ?? "").replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  return m ? Math.round(Number(m[0])) : 0; // whole rupees
};

function brandOf(title: string): Brand | undefined {
  return BRANDS.find((b) => b.prefix.test(title.trim()));
}

function toItem(raw: Record<string, unknown>, category: CategorySlug, brands: Brand[]): OneMgItem | null {
  const name = String(raw.header ?? "").trim();
  const price = raw.price as { mrp?: string; discountedPrice?: string } | undefined;
  const id = String(raw.id ?? "");
  if (!name || !id || !price) return null;
  const brand = brandOf(name) ?? (brands.length === 1 ? brands[0] : undefined);
  if (!brand) return null;
  const selling = rupees(price.discountedPrice) || rupees(price.mrp);
  if (!selling) return null;
  const rating = raw.rating as { averageRating?: number; totalRatings?: number } | undefined;
  const href = String(raw.redirectUrl ?? raw.url ?? "");
  return {
    id,
    name,
    size: (raw.subHeader as string) ?? (raw.subText as string) ?? null,
    price: selling,
    mrp: rupees(price.mrp) || selling,
    inStock: raw.available !== false,
    rating: rating?.averageRating ?? null,
    reviews: rating?.totalRatings ?? 0,
    url: href.startsWith("http") ? href : `${SOURCES.onemg.origin}${href}`,
    image: (raw.imageUrl as string) ?? null,
    brand,
    category,
  };
}

function gridItems(page: PageData) {
  const grid = (page.widgets ?? []).find((w) => w.type === "sku");
  return (grid?.data ?? []) as Record<string, unknown>[];
}

export async function fetchOneMg(log: (m: string) => void = () => {}) {
  const items = new Map<string, OneMgItem>();
  const errors: string[] = [];

  for (const cat of ONEMG_CATEGORIES) {
    try {
      // 1) Learn the exact brand names this category uses.
      const first = await getPage(cat.path);
      const brandFilter = first.filterData?.values?.find((v) => v.name.toLowerCase() === "brand");
      const wanted = (brandFilter?.filters ?? [])
        .map((f) => ({ n: f.value, count: f.count ?? 0, b: BRANDS.find((b) => b.onemg.test(f.value)) }))
        .filter((x): x is { n: string; count: number; b: Brand } => !!x.b && x.count > 0);
      if (!wanted.length) {
        log(`1mg          ${cat.path.split("/").pop()} none of our brands`);
        continue;
      }

      // 2) A page shows 20 products, so pack small brands together into groups of
      //    at most 20 (one request each). A brand with more gets its own group,
      //    read in up to four sort orders (cheapest and dearest ends first).
      const groups: (typeof wanted)[] = [];
      let open: typeof wanted = [];
      let openCount = 0;
      for (const w of [...wanted].sort((a, b) => a.count - b.count)) {
        if (w.count > PAGE) {
          groups.push([w]);
        } else if (openCount + w.count > PAGE) {
          groups.push(open);
          open = [w];
          openCount = w.count;
        } else {
          open.push(w);
          openCount += w.count;
        }
      }
      if (open.length) groups.push(open);

      const expected = wanted.reduce((s, w) => s + w.count, 0);
      const seen = new Set<string>();
      for (const group of groups) {
        const brands = [...new Set(group.map((w) => w.b))];
        const groupTotal = group.reduce((s, w) => s + w.count, 0);
        const groupSeen = new Set<string>();
        for (const sort of SORTS) {
          await sleep(DELAY_MS);
          const page = await getPage(cat.path, { brand: group.map((w) => w.n).join(","), filter: "true", sort });
          for (const raw of gridItems(page)) {
            const it = toItem(raw, cat.slug, brands);
            if (!it) continue;
            groupSeen.add(it.id);
            seen.add(it.id);
            if (!items.has(it.id)) items.set(it.id, it);
          }
          if (groupSeen.size >= Math.min(groupTotal, page.meta?.total_record_count ?? groupTotal)) break;
        }
      }
      const gap = seen.size < expected ? ` (${expected - seen.size} not reached)` : "";
      log(`1mg          ${cat.path.split("/").pop()?.padEnd(24)} ${seen.size}/${expected}${gap}`);
      await sleep(DELAY_MS);
    } catch (e) {
      errors.push(`onemg${cat.path}: ${(e as Error).message}`);
      log(`1mg          ${cat.path} FAILED: ${(e as Error).message}`);
    }
  }
  return { items: [...items.values()], errors };
}
