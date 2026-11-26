"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RefreshCwIcon, SearchIcon, SlidersHorizontalIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { count, inr, timeAgo } from "@/lib/format";
import { ProductRow, ROW_GRID, type ApiLine } from "./product-row";

interface ApiResponse {
  items: ApiLine[];
  total: number;
  page: number;
  limit: number;
  priceRange: { min: number; max: number } | null;
  categories: { slug: string; label: string; count: number }[];
  brands: { id: string; label: string; count: number }[];
  lastUpdated: string | null;
}

const SORTS = {
  value: "Best value",
  protein: "Cheapest protein per kg",
  unit: "Lowest price per kg",
  price: "Lowest price",
  rating: "Top rated",
} as const;

interface ScrapeRunView {
  status: "running" | "ok" | "error";
  step?: string;
  counts?: Record<string, number>;
  errors?: string[];
}

const STORES = { all: "All stores", muscleblaze: "MuscleBlaze", healthkart: "HealthKart", onemg: "Tata 1mg" } as const;
const RATINGS = { "0": "Any", "4": "4+", "4.5": "4.5+" } as const;
const LIMIT = 40;

/** Filters live in the URL so a view can be bookmarked and shared. */
function useFilters() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const f = {
    category: sp.get("category") ?? "all",
    brand: sp.get("brand") ?? "all",
    q: sp.get("q") ?? "",
    sort: (sp.get("sort") ?? "value") as keyof typeof SORTS,
    source: (sp.get("source") ?? "all") as keyof typeof STORES,
    minRating: (sp.get("minRating") ?? "0") as keyof typeof RATINGS,
    maxPrice: sp.get("maxPrice") ?? "",
    inStock: sp.get("inStock") !== "0",
    certified: sp.get("certified") === "1",
    page: Number(sp.get("page") ?? 1),
  };
  const set = useCallback(
    (patch: Partial<Record<keyof typeof f, string | number | boolean>>) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        const s = typeof v === "boolean" ? (v ? "" : "0") : String(v);
        const isDefault =
          s === "" ||
          (k === "category" && s === "all") ||
          (k === "brand" && s === "all") ||
          (k === "sort" && s === "value") ||
          (k === "source" && s === "all") ||
          (k === "minRating" && s === "0") ||
          (k === "page" && s === "1");
        if (isDefault) next.delete(k);
        else next.set(k, s);
      }
      if (!("page" in patch)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [sp, router, pathname],
  );
  return { f, set, query: sp.toString() };
}

export function Dashboard() {
  const { f, set, query } = useFilters();
  const [data, setData] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  // Loading = the last finished request isn't the one the current URL asks for.
  const requestKey = `${query}#${reload}`;
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const loading = settledKey !== requestKey;
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState(f.q);

  // Debounce the search box into the URL.
  useEffect(() => {
    if (search === f.q) return;
    const t = setTimeout(() => set({ q: search }), 300);
    return () => clearTimeout(t);
  }, [search, f.q, set]);

  useEffect(() => {
    const ctrl = new AbortController();
    const params = new URLSearchParams(query);
    params.set("limit", String(LIMIT));
    if (params.get("source") === "all") params.delete("source");
    fetch(`/api/products?${params}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`The server answered ${r.status}`);
        return r.json() as Promise<ApiResponse>;
      })
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setSettledKey(`${query}#${reload}`);
      });
    return () => ctrl.abort();
  }, [query, reload]);

  // A scrape runs in the background for a few minutes; follow it until it ends.
  const followRun = useCallback(async () => {
    setRefreshing(true);
    const id = "scrape";
    toast.loading("Reading MuscleBlaze, HealthKart and Tata 1mg. This takes about 3 minutes.", { id });
    try {
      for (;;) {
        await new Promise((r) => setTimeout(r, 3000));
        const r = await fetch("/api/scrape", { cache: "no-store" });
        const { lastRun } = (await r.json()) as { lastRun: ScrapeRunView | null };
        if (!lastRun) throw new Error("No run found");
        if (lastRun.status === "running") {
          toast.loading(`Refreshing prices: ${lastRun.step ?? "starting"}`, { id });
          continue;
        }
        if (lastRun.status === "error") throw new Error(lastRun.errors?.at(-1) ?? "the scrape failed");
        const c = lastRun.counts ?? {};
        toast.success(`Updated ${count(c.lines ?? 0)} products (${count(c.products ?? 0)} sizes and flavours)`, { id });
        setReload((n) => n + 1);
        return;
      }
    } catch (e) {
      toast.error(`Couldn't refresh prices: ${(e as Error).message}`, { id });
    } finally {
      setRefreshing(false);
    }
  }, []);

  async function refreshPrices() {
    const r = await fetch("/api/scrape", { method: "POST" });
    if (r.status !== 202 && r.status !== 409) {
      toast.error(`Couldn't start a refresh: the server answered ${r.status}`);
      return;
    }
    void followRun(); // 409: one is already running, so follow that one
  }

  // Opened the page while a scrape is running? Show it.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/scrape", { cache: "no-store" })
      .then((r) => r.json())
      .then(({ lastRun }: { lastRun: ScrapeRunView | null }) => {
        if (!cancelled && lastRun?.status === "running") void followRun();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [followRun]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;
  const filtersActive =
    f.q || f.source !== "all" || f.minRating !== "0" || f.maxPrice || !f.inStock || f.certified || f.category !== "all" || f.brand !== "all";
  const allCount = data?.categories.reduce((s, c) => s + c.count, 0) ?? 0;
  const categoryLabel = data?.categories.find((c) => c.slug === f.category)?.label;
  const brandLabel = data?.brands.find((b) => b.id === f.brand)?.label;
  const activeLabel = [brandLabel, categoryLabel ?? (brandLabel ? "products" : "All products")].filter(Boolean).join(" ");

  return (
    <div className="flex min-h-screen flex-col">
      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-rule bg-background">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-4 px-4 sm:px-6">
          <Link href="/" className="whitespace-nowrap font-semibold tracking-tight no-underline">
            Get Your Protein
          </Link>
          <span className="hidden text-sm text-muted-foreground md:inline">
            Prices updated {timeAgo(data?.lastUpdated ?? null)}
          </span>
          <Button variant="outline" className="ml-auto h-9" onClick={refreshPrices} disabled={refreshing}>
            <RefreshCwIcon data-icon="inline-start" className={refreshing ? "motion-safe:animate-spin" : ""} />
            {refreshing ? "Refreshing" : "Refresh prices"}
          </Button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* filters */}
        <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)] lg:self-start lg:overflow-y-auto lg:pr-1 lg:pb-4" aria-label="Filters">
          <Button
            variant="outline"
            className="h-9 w-full lg:hidden"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((s) => !s)}
          >
            <SlidersHorizontalIcon data-icon="inline-start" />
            {showFilters ? "Hide filters" : "Filters"}
          </Button>
          <div className={`${showFilters ? "mt-4 grid" : "hidden"} gap-6 lg:mt-0 lg:grid`}>
            <nav aria-label="Categories">
              <p className="mb-2 text-sm text-muted-foreground">Category</p>
              <ul className="grid gap-0.5">
                {[{ slug: "all", label: "All products", count: allCount }, ...(data?.categories ?? [])].map((c) => (
                  <li key={c.slug}>
                    <button
                      type="button"
                      onClick={() => set({ category: c.slug })}
                      aria-current={f.category === c.slug ? "page" : undefined}
                      className="flex h-9 w-full items-center justify-between rounded-md px-2.5 text-left text-sm transition-colors duration-150 hover:bg-secondary aria-[current=page]:bg-stock aria-[current=page]:font-medium aria-[current=page]:shadow-[var(--edge-stock)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-focus)] active:translate-y-px disabled:opacity-50"
                    >
                      <span className="truncate">{c.label}</span>
                      <span className="fig text-xs text-muted-foreground">{data ? c.count : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            <FilterGroup label="Brand">
              <Select
                items={{ all: "All brands", ...Object.fromEntries((data?.brands ?? []).map((b) => [b.id, b.label])) }}
                value={f.brand}
                onValueChange={(v) => v && set({ brand: v })}
              >
                <SelectTrigger className="h-9 w-full" aria-label="Brand">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All brands</SelectItem>
                  {(data?.brands ?? []).map((b) => (
                    <SelectItem key={b.id} value={b.id} disabled={b.count === 0}>
                      <span className="flex w-full justify-between gap-4">
                        {b.label}
                        <span className="fig text-xs text-muted-foreground">{b.count}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterGroup>

            <FilterGroup label="Sold at">
              <Select items={STORES} value={f.source} onValueChange={(v) => v && set({ source: v })}>
                <SelectTrigger className="h-9 w-full" aria-label="Sold at">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STORES).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterGroup>

            <FilterGroup label="Minimum rating">
              <Groove
                options={RATINGS}
                value={f.minRating}
                onChange={(v) => set({ minRating: v })}
                label="Minimum rating"
              />
            </FilterGroup>

            <FilterGroup label="Maximum price" htmlFor="maxPrice">
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                <Input
                  id="maxPrice"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  placeholder={data?.priceRange ? String(data.priceRange.max) : "Any"}
                  value={f.maxPrice}
                  onChange={(e) => set({ maxPrice: e.target.value })}
                  className="fig h-9 pl-6"
                />
              </div>
            </FilterGroup>

            <div className="grid gap-3">
              <label className="flex items-center gap-2.5 text-sm">
                <Checkbox checked={f.inStock} onCheckedChange={(v) => set({ inStock: v === true })} />
                In stock only
              </label>
              <label className="flex items-center gap-2.5 text-sm">
                <Checkbox checked={f.certified} onCheckedChange={(v) => set({ certified: v === true ? "1" : "" })} />
                Third-party tested only
              </label>
            </div>

            {filtersActive && (
              <Button
                variant="ghost"
                className="h-9 justify-start px-2.5"
                onClick={() => {
                  setSearch("");
                  set({ category: "all", brand: "all", q: "", source: "all", minRating: "0", maxPrice: "", inStock: true, certified: "" });
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </aside>

        {/* results */}
        <main className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl">{activeLabel}</h1>
              <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
                {data ? `${count(data.total)} results` : "Loading"}
                {data?.priceRange && data.total > 0
                  ? `, from ${inr(data.priceRange.min)} to ${inr(data.priceRange.max)}`
                  : ""}
              </p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  aria-label="Search products"
                  placeholder="Search whey, creatine, chocolate"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9 pl-8"
                />
              </div>
              <Select items={SORTS} value={f.sort} onValueChange={(v) => v && set({ sort: v })}>
                <SelectTrigger className="h-9 min-w-48" aria-label="Sort by">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SORTS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <section className="stock mt-5 overflow-hidden" aria-busy={loading}>
            <div className={`hidden gap-x-4 border-b border-rule px-4 py-2.5 text-sm text-muted-foreground md:grid ${ROW_GRID}`}>
              <span />
              <span>Product</span>
              <span>Rating</span>
              <span>Best unit price</span>
              <span>Cheapest pack</span>
              <span className="text-right">Value</span>
            </div>

            {error ? (
              <State
                title="Couldn't load products"
                body={`${error}. Check that MongoDB is running, then try again.`}
                action={<Button onClick={() => setReload((n) => n + 1)}>Try again</Button>}
              />
            ) : !data ? (
              <RowsSkeleton />
            ) : data.total === 0 && allCount === 0 && !filtersActive ? (
              <State
                title="No prices yet"
                body="Fetch today's prices from MuscleBlaze and HealthKart. It takes about 30 seconds."
                action={
                  <Button onClick={refreshPrices} disabled={refreshing}>
                    Fetch prices
                  </Button>
                }
              />
            ) : data.total === 0 ? (
              <State
                title="Nothing matches"
                body="Try a lower rating, a higher price limit or another category."
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      set({ brand: "all", q: "", source: "all", minRating: "0", maxPrice: "", inStock: true, certified: "" });
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <ul className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {data.items.map((l) => (
                  <ProductRow key={l._id} l={l} />
                ))}
              </ul>
            )}
          </section>

          {data && totalPages > 1 && (
            <nav aria-label="Pages" className="mt-5 flex items-center justify-between gap-4 text-sm">
              <Button variant="outline" className="h-9" disabled={f.page <= 1} onClick={() => set({ page: f.page - 1 })}>
                Previous
              </Button>
              <span className="fig text-muted-foreground">
                Page {f.page} of {totalPages}
              </span>
              <Button
                variant="outline"
                className="h-9"
                disabled={f.page >= totalPages}
                onClick={() => set({ page: f.page + 1 })}
              >
                Next
              </Button>
            </nav>
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            Prices come from each store&rsquo;s public listings and change often. Confirm on the store before you pay.
          </p>
        </main>
      </div>
    </div>
  );
}

function FilterGroup({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div>
      {htmlFor ? (
        <label htmlFor={htmlFor} className="mb-2 block text-sm text-muted-foreground">
          {label}
        </label>
      ) : (
        <p className="mb-2 text-sm text-muted-foreground">{label}</p>
      )}
      {children}
    </div>
  );
}

function Groove<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Record<T, string>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="groove flex w-full" role="group" aria-label={label}>
      {(Object.entries(options) as [T, string][]).map(([k, l]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className="!min-h-8 flex-1 !px-2 text-sm"
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function State({ title, body, action }: { title: string; body: string; action: React.ReactNode }) {
  return (
    <div className="grid place-items-center px-6 py-20 text-center">
      <h2 className="text-xl">{title}</h2>
      <p className="mt-2 max-w-[44ch] text-sm text-muted-foreground">{body}</p>
      <div className="mt-6">{action}</div>
    </div>
  );
}

function RowsSkeleton() {
  return (
    <ul aria-label="Loading products">
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="flex items-center gap-4 border-b border-rule px-4 py-4">
          <Skeleton className="size-14 rounded-md" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-8 w-48 md:block" />
        </li>
      ))}
    </ul>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6">
      <Skeleton className="h-8 w-48" />
      <div className="stock mt-6">
        <RowsSkeleton />
      </div>
    </div>
  );
}
