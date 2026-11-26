# Get Your Protein

Find the cheapest well-rated protein and supplements from 16 popular brands. The app reads **MuscleBlaze.com**, **HealthKart** and **Tata 1mg**, matches the same product across stores, and ranks everything by a value score: half price (per kg of protein where known), half rating.

Brands: MuscleBlaze, Optimum Nutrition, Myprotein, Avvatar, AS-IT-IS Nutrition, Nakpro, Dymatize, GNC, MuscleTech, Labrada, Ultimate Nutrition, Nutrabay, TrueBasics, The Whole Truth, Fast&Up, Wellcore. Add one in `BRANDS` in `src/lib/categories.ts`.

- `/`: landing page with live price comparisons
- `/dashboard`: one row per product (all sizes and flavours inside), filterable by category, brand, store, rating, price and third-party testing; sortable by value, price per kg of protein, ₹/kg, price or rating
- `/product/[slug]`: one page per product with every size and flavour, both stores' prices, certifications and the brand's key points

Built with Next.js 16, Tailwind CSS v4, shadcn/ui and MongoDB.

## Run it

```bash
brew services start mongodb-community   # or any MongoDB; set MONGODB_URI to point elsewhere
npm install
npm run scrape                           # ~4 min, fills the database
npm run dev                              # http://localhost:3000
```

Use the **Refresh prices** button on the dashboard (or `POST /api/scrape`) to re-scrape at any time. It runs in the background; the dashboard shows each step until it finishes.

| Env var       | Default                     |
| ------------- | --------------------------- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017` |
| `MONGODB_DB`  | `getyourprotein`            |

## How the scraper works

MuscleBlaze and HealthKart run on the same commerce backend. Their own web pages load product lists from a public JSON API, and the scraper calls the same endpoints (no HTML parsing):

| Store       | Endpoint                                          | Store id |
| ----------- | ------------------------------------------------- | -------- |
| MuscleBlaze | `/api/catalog/results/<category navKey>?pageNo&perPage` | `st=9`   |
| HealthKart  | `/api/search/v2/results?txtQ=<brand>&pageNo&perPage` | `st=1`   |

Both stores tag each variant with the same SKU code (`oldVarId`, e.g. `NUT1369-77`), so MuscleBlaze products match across them exactly. Other brands come from HealthKart and are filed by HealthKart's category names. Requests are sequential with a 400 ms pause; both sites' `robots.txt` allow crawling.

**Tata 1mg** category pages (`/categories/...`, allowed by its robots.txt; `/search` is not used) embed their product grid as JSON. For each category the scraper reads the brand filter's names and counts, then asks for our brands in requests of at most 20 products (`brand=A,B,C`), 1.2 s apart; a brand with more than 20 is read in up to four sort orders. Big whey ranges (Nakpro, MuscleBlaze) can exceed what four orders reach, and the run log says how many were missed.

1mg shares no SKU codes, so a 1mg listing is matched to a known variant only if the brand, pack size (within 3%), product name and flavour agree and the price is within 25%. Unmatched listings join their product line as an extra size or flavour when the name clearly matches, or become their own product. A wrong match would show a wrong price, so the rules err towards not matching.

MongoDB holds three collections:

- `products`: one document per variant (one size in one flavour), `_id` = SKU, with one offer per store, best in-stock price, price per kg / per unit / per kg of protein, and value score.
- `lines`: one document per product. Every size and flavour of e.g. *Biozyme Performance Whey* sits inside one entry, so different weights never become separate rows. Store relistings ("Old MRP", "OP", "Powders", ®) merge into the same product.
- `scrape_runs`: a log of every run.

**Certifications** (Labdoor, Informed Choice, Trustified, NABL, SGS, GMP) are read from the brand's own product tags and key points. The sentence that makes the claim is stored and shown on the product page. These are the brand's claims; the app does not check them with the certifier.

**Protein %** per serving comes from the listing, giving a price per kg of actual protein. Where it's known, the value score ranks by that instead of price per kg of powder.

**Value score (0–100), worked out within each category:**

- 50 points for price: where the product's ₹ per kg of protein (else ₹/kg, else ₹/tablet) ranks among in-stock products of the same kind. Each measure is ranked separately.
- 50 points for rating: a Bayesian average, so 5★ from 3 reviews doesn't beat 4.6★ from 20,000.

## API

`GET /api/products`: one row per product. `category`, `q`, `source` (`muscleblaze` | `healthkart`), `minRating`, `maxPrice`, `certified=1`, `inStock` (default on, `0` to include out of stock), `sort` (`value` | `protein` | `unit` | `price` | `rating`), `page`, `limit`.

`GET /api/products/:slug`: one product with every size, flavour and store price, plus four alternatives.

`POST /api/scrape` runs a scrape. `GET /api/scrape` shows the last run.

## Other stores

| Store         | Status | Why |
| ------------- | ------ | --- |
| MuscleBlaze   | Done   | Public JSON API |
| HealthKart    | Done   | Same API family, all 16 brands |
| Tata 1mg      | Done   | Category pages, matched by brand, size, name and flavour |
| Tata CLiQ     | Nothing to add | Its category sitemaps have no protein or supplement categories, only health devices. |
| Amazon.in     | Not built | Conditions of Use forbid robots and data mining. Legitimate route: Product Advertising API (Amazon Associates account). |
| Flipkart      | Not built | Served a CAPTCHA to scripted requests. Legitimate route: Flipkart Affiliate API. |
| Nykaa         | Not built | Its bot protection denies scripted requests outright, even for robots.txt. |

The scraper respects robots.txt, waits between requests, and doesn't rotate proxies or user agents, solve CAPTCHAs or otherwise get around a site's bot protection.

Adding a store means a fetcher that returns listings with brand, title, size, price, MRP, stock and URL (see `src/lib/scraper/onemg.ts`), then reusing `src/lib/scraper/match.ts` to match them to known products.
# GetYourSupp
