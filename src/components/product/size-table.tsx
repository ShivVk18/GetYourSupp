import { ChevronDownIcon } from "lucide-react";
import { SOURCE_IDS, SOURCES, type SourceId } from "@/lib/categories";
import { inr, inrUnit } from "@/lib/format";
import type { LineSize, Offer, ProductLine } from "@/lib/types";

// size | unit price | one column per store that sells this product | value | chevron
// (whole class names, so Tailwind can see them)
const GRIDS: Record<number, string> = {
  1: "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_8rem_3.5rem_1.5rem]",
  2: "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_8rem_8rem_3.5rem_1.5rem]",
  3: "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_7rem_7rem_7rem_3.5rem_1.5rem]",
};

/** Cheapest in-stock offer at a store for this size, across its flavours. */
function storeBest(size: LineSize, source: SourceId) {
  let best: (Offer & { flavour: string | null }) | null = null;
  for (const v of size.variants) {
    for (const o of v.offers) {
      if (o.source !== source) continue;
      const better =
        !best || (o.inStock && !best.inStock) || (o.inStock === best.inStock && o.price < best.price);
      if (better) best = { ...o, flavour: v.flavour };
    }
  }
  return best;
}

function unitLabel(s: LineSize) {
  if (s.pricePerKgProtein != null) return `${inrUnit(s.pricePerKgProtein)}/kg protein`;
  if (s.pricePerKg != null) return `${inrUnit(s.pricePerKg)}/kg`;
  if (s.pricePerUnit != null) return `${inrUnit(s.pricePerUnit)} each`;
  return "";
}

function weightNote(s: LineSize) {
  if (s.grams == null || /\b(g|kg)\b/i.test(s.size)) return null;
  return s.grams >= 1000 ? `${(s.grams / 1000).toFixed(s.grams % 1000 ? 2 : 0)} kg` : `${s.grams} g`;
}

function PriceCell({ offer, cheapest }: { offer: Offer | null; cheapest: boolean }) {
  if (!offer) return <span className="text-sm text-muted-foreground">Not listed</span>;
  return (
    <span className="text-sm data-[oos=true]:text-muted-foreground" data-oos={!offer.inStock}>
      <span className="fig">{inr(offer.price)}</span>
      {!offer.inStock ? (
        <span className="block text-xs">out of stock</span>
      ) : cheapest ? (
        <span className="block text-xs text-signal">cheapest</span>
      ) : null}
    </span>
  );
}

export function SizeTable({ line }: { line: ProductLine }) {
  const STORE_IDS: SourceId[] = SOURCE_IDS.filter((id) => line.sources.includes(id));
  const GRID = GRIDS[STORE_IDS.length] ?? GRIDS[3];
  return (
    <div className="stock mt-6 overflow-hidden">
      <div className={`hidden gap-x-4 border-b border-rule px-4 py-2.5 text-sm text-muted-foreground md:grid ${GRID}`}>
        <span>Size</span>
        <span>Unit price</span>
        {STORE_IDS.map((s) => (
          <span key={s}>{SOURCES[s].label}</span>
        ))}
        <span className="text-right">Value</span>
        <span />
      </div>
      {line.sizes.map((s) => {
        const offers = STORE_IDS.map((id) => storeBest(s, id));
        const livePrices = offers.filter((o) => o?.inStock).map((o) => o!.price);
        const min = livePrices.length > 1 && new Set(livePrices).size > 1 ? Math.min(...livePrices) : null;
        const note = weightNote(s);
        return (
          <details key={s.size} className="group border-b border-rule last:border-b-0">
            <summary
              className={`grid cursor-pointer list-none items-center gap-x-4 gap-y-1 px-4 py-4 transition-colors duration-150 hover:bg-secondary/60 active:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-focus)] [&::-webkit-details-marker]:hidden ${GRID}`}
            >
              <span>
                <span className="font-medium">{s.size}</span>
                {note && <span className="text-sm text-muted-foreground"> ({note})</span>}
                <span className="block text-xs text-muted-foreground">
                  {s.variants.length} {s.variants.length === 1 ? "flavour" : "flavours"}
                  {!s.inStock && ", out of stock"}
                </span>
              </span>
              <span className="fig hidden text-sm md:block">{unitLabel(s)}</span>
              {offers.map((o, i) => (
                <span key={STORE_IDS[i]} className="hidden md:block">
                  <PriceCell offer={o} cheapest={min != null && o?.inStock === true && o.price === min} />
                </span>
              ))}
              {/* phone: one line with the best price */}
              <span className="fig text-right text-sm md:hidden">
                {inr(s.bestPrice)}
                <span className="block text-xs text-muted-foreground">{SOURCES[s.bestSource].label}</span>
              </span>
              <span className="fig hidden text-right text-lg md:block">{s.valueScore}</span>
              <ChevronDownIcon
                aria-hidden
                className="hidden size-4 text-muted-foreground motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180 md:block"
              />
            </summary>

            <div className="bg-secondary/50 px-4 pt-1 pb-4">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Flavours in {s.size}</caption>
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2 font-normal">Flavour</th>
                    {STORE_IDS.map((id) => (
                      <th key={id} className="py-2 text-right font-normal">
                        {SOURCES[id].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.variants.map((v) => (
                    <tr key={v.sku} className="border-t border-rule">
                      <td className="py-2 pr-3">
                        {v.flavour ?? "Unflavoured"}
                        <span className="fig block text-xs text-muted-foreground">SKU {v.sku}</span>
                      </td>
                      {STORE_IDS.map((id) => {
                        const o = v.offers.find((x) => x.source === id);
                        return (
                          <td key={id} className="py-2 text-right">
                            {o ? (
                              <a
                                href={o.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="fig data-[oos=true]:text-muted-foreground"
                                data-oos={!o.inStock}
                                aria-label={`${inr(o.price)} at ${SOURCES[id].label}${o.inStock ? "" : ", out of stock"}, opens the store`}
                              >
                                {inr(o.price)}
                                {!o.inStock && <span className="block text-xs no-underline">out of stock</span>}
                              </a>
                            ) : (
                              <span className="text-muted-foreground">Not listed</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        );
      })}
    </div>
  );
}
