# Get Your Protein

Find the cheapest well-rated MuscleBlaze protein and supplements. The app scrapes **MuscleBlaze.com** and **HealthKart**, matches the same product across both stores, and ranks everything by a value score: half price per kg (or per tablet), half rating.

- `/`: landing page with live price comparisons
- `/dashboard`: one row per product (all sizes and flavours inside), filterable by category, store, rating, price and third-party testing; sortable by value, price per kg of protein, ₹/kg, price or rating
- `/product/[slug]`: one page per product with every size and flavour, both stores' prices, certifications and the brand's key points

Built with Next.js 16, Tailwind CSS v4, shadcn/ui and MongoDB.

## Run it

```bash
brew services start mongodb-community   # or any MongoDB; set MONGODB_URI to point elsewhere
npm install
npm run scrape                           # ~30 s, fills the database
npm run dev                              # http://localhost:3000
```

Use the **Refresh prices** button on the dashboard (or `POST /api/scrape`) to re-scrape at any time.

| Env var       | Default                     |
| ------------- | --------------------------- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017` |
| `MONGODB_DB`  | `getyourprotein`            |

## How the scraper works

MuscleBlaze and HealthKart run on the same commerce backend. Their own web pages load product lists from a public JSON API, and the scraper calls the same endpoints (no HTML parsing):

| Store       | Endpoint                                          | Store id |
| ----------- | ------------------------------------------------- | -------- |
| MuscleBlaze | `/api/catalog/results/<category navKey>?pageNo&perPage` | `st=9`   |
| HealthKart  | `/api/search/v2/results?txtQ=muscleblaze&pageNo&perPage` | `st=1`   |

Both stores tag each variant with the same SKU code (`oldVarId`, e.g. `NUT1369-77`), so a product is matched across stores exactly, not by fuzzy name matching. Requests are sequential with a 400 ms pause; both sites' `robots.txt` allow crawling.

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
| HealthKart    | Done   | Same API family |
| Amazon.in     | Not built | Conditions of Use forbid robots and data mining. Legitimate route: Product Advertising API (Amazon Associates account). |
| Flipkart      | Not built | Served a CAPTCHA to scripted requests. Legitimate route: Flipkart Affiliate API. |
| Tata 1mg      | Not built | robots.txt disallows `/search`; served a CAPTCHA to scripted requests. |
| Tata CLiQ     | Not built | robots.txt disallows `/search/`; brand pages not yet assessed. |
| Nykaa         | Not built | Its bot protection denies scripted requests outright, even for robots.txt. |

Adding a store means writing a fetcher in `src/lib/scraper/sources.ts` that returns variants with a store, price, MRP, stock flag and URL, plus a way to match them to a SKU (for Amazon/Flipkart, by name + size).
