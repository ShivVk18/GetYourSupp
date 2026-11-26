import Image from "next/image";
import { StarIcon } from "lucide-react";
import { SOURCES } from "@/lib/categories";
import { count, inr, shortName, unitPriceLabel } from "@/lib/format";
import type { Offer, Product } from "@/lib/types";

export type ApiProduct = Omit<Product, "updatedAt" | "offers"> & {
  offers: (Omit<Offer, "scrapedAt"> & { scrapedAt: string })[];
  unitPrice: number;
  flavourCount?: number;
};

/** One product, both stores' prices side by side, the cheaper one marked. */
export function ProductRow({ p }: { p: ApiProduct }) {
  const unit = unitPriceLabel(p);
  const offers = [...p.offers].sort((a, b) => a.price - b.price);
  const prices = new Set(offers.map((o) => o.price));
  const differ = prices.size > 1;
  const discount = p.mrp > p.bestPrice ? Math.round(((p.mrp - p.bestPrice) / p.mrp) * 100) : 0;

  return (
    <li className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-4 gap-y-3 border-b border-rule px-4 py-4 transition-colors duration-150 hover:bg-secondary/60 md:grid-cols-[56px_minmax(0,1fr)_7rem_8rem_minmax(0,15rem)_3.5rem] md:items-center">
      <div className="relative size-14 overflow-hidden rounded-md bg-stock shadow-[var(--edge-stock)]">
        {p.image && (
          <Image src={p.image} alt="" fill sizes="56px" className="object-contain p-1" />
        )}
      </div>

      <div className="min-w-0">
        <p className="truncate font-medium" title={p.name}>
          {shortName(p.baseName)}
        </p>
        <p className="truncate text-sm text-muted-foreground">
          {p.size}
          {p.flavour ? `, ${p.flavour}` : ""}
          {p.flavourCount && p.flavourCount > 1 ? ` (+${p.flavourCount - 1} flavours)` : ""}
        </p>
        {!p.inStock && <p className="mt-1 text-xs text-destructive">Out of stock on both stores</p>}
      </div>

      {/* rating */}
      <div className="col-start-2 flex items-center gap-1.5 text-sm md:col-start-auto">
        {p.rating ? (
          <>
            <StarIcon aria-hidden className="size-3.5 fill-current" />
            <span className="fig">{p.rating.toFixed(1)}</span>
            <span className="fig text-muted-foreground">({count(p.reviews)})</span>
          </>
        ) : (
          <span className="text-muted-foreground">No ratings</span>
        )}
      </div>

      {/* unit price */}
      <div className="col-start-2 md:col-start-auto">
        {unit && (
          <p className="fig text-sm">
            {unit.value}
            <span className="text-muted-foreground">{unit.unit}</span>
          </p>
        )}
        {discount > 0 && <p className="text-xs text-muted-foreground">{discount}% off MRP</p>}
      </div>

      {/* both stores */}
      <ul className="col-start-2 grid gap-1.5 md:col-start-auto">
        {offers.map((o) => {
          const best = differ && o.price === offers[0].price;
          return (
            <li key={o.source}>
              <a
                href={o.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-baseline justify-between gap-3 rounded-md px-2 py-1 text-sm no-underline outline-offset-0 hover:bg-stock hover:shadow-[var(--edge-stock)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:translate-y-px data-[best=true]:font-medium data-[oos=true]:opacity-55"
                data-best={best}
                data-oos={!o.inStock}
                aria-label={`${inr(o.price)} at ${SOURCES[o.source].label}${o.inStock ? "" : ", out of stock"}, opens the store`}
              >
                <span className="truncate">
                  {SOURCES[o.source].label}
                  {best && <span className="ml-2 text-xs text-signal">cheapest</span>}
                </span>
                <span className="fig group-hover:underline">{inr(o.price)}</span>
              </a>
            </li>
          );
        })}
      </ul>

      {/* value score */}
      <div className="col-start-2 flex items-center gap-2 md:col-start-auto md:justify-end" title="Value score out of 100">
        <span className="text-sm text-muted-foreground md:hidden">Value score</span>
        <span className="fig text-lg">{p.valueScore}</span>
      </div>
    </li>
  );
}
