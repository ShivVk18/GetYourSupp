import { SOURCES } from "@/lib/categories";
import { inr, shortName } from "@/lib/format";
import type { Product } from "@/lib/types";

/** The signature: one real SKU's two receipts on the desk, the cheaper one pressed "Cheapest". */
export function PriceSlips({ product }: { product: Product }) {
  const offers = [...product.offers].sort((a, b) => b.price - a.price); // dearer one underneath
  const cheapest = Math.min(...offers.map((o) => o.price));
  const saving = Math.max(...offers.map((o) => o.price)) - cheapest;

  return (
    <figure className="m-0">
      <div className="desk relative grid min-h-[520px] place-items-center overflow-hidden rounded-[var(--radius-card)] p-6 sm:p-10">
        <div className="relative w-full max-w-[420px]">
          {offers.map((o, i) => {
            const isCheapest = o.price === cheapest;
            return (
              <article
                key={o.source}
                className="stock slip slip--enter relative p-6 sm:p-7"
                style={
                  {
                    "--tilt": i === 0 ? "-4deg" : "2.5deg",
                    "--delay": `${i * 160}ms`,
                    marginTop: i === 0 ? 0 : "20px",
                    marginLeft: i === 0 ? 0 : "28px",
                    marginRight: i === 0 ? "28px" : 0,
                    zIndex: i + 1,
                  } as React.CSSProperties
                }
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-base font-semibold tracking-tight">{SOURCES[o.source].label}</h3>
                  <span className="fig text-xs text-muted-foreground">SKU {product._id}</span>
                </div>
                <p className="mt-3 text-sm leading-snug">{shortName(product.baseName)}</p>
                <p className="text-sm text-muted-foreground">
                  {[product.size, product.flavour].filter(Boolean).join(", ")}
                </p>
                <div className="mt-5 border-t border-input pt-4">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-muted-foreground">MRP</span>
                    <span className="fig text-muted-foreground line-through">{inr(o.mrp)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-4">
                    <span className="font-medium">You pay</span>
                    <span className="fig text-2xl">{inr(o.price)}</span>
                  </div>
                </div>
                {isCheapest && (
                  <p className="mt-2 text-right">
                    <span className="pressed text-3xl">Cheapest</span>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted-foreground">
        Today&rsquo;s prices for the most-reviewed tub that differs between the two stores: {inr(saving)} apart.
      </figcaption>
    </figure>
  );
}

export function PriceSlipsSkeleton() {
  return (
    <div className="desk grid min-h-[520px] place-items-center rounded-[var(--radius-card)]">
      <div className="stock h-64 w-full max-w-[420px] animate-pulse opacity-70" />
    </div>
  );
}
