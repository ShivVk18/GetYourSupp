# Get Your Protein

Find the cheapest well-rated MuscleBlaze protein and supplements. The app scrapes **MuscleBlaze.com** and **HealthKart**, matches the same product across both stores, and ranks everything by a value score: half price per kg (or per tablet), half rating.

- `/`: landing page with live price comparisons
- `/dashboard`: every product, filterable by category, store, rating and price, sortable by value, ₹/kg, price, rating or discount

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

Each product in MongoDB (`products` collection, `_id` = SKU) stores one offer per store, the best in-stock price, price per kg or per unit (parsed from the pack size), and its value score. Every run is logged in `scrape_runs`.

**Value score (0–100), worked out within each category:**

- 50 points for price: where the product's ₹/kg (or ₹/tablet) ranks among in-stock products of the same kind. Weight-based and count-based products are ranked separately.
- 50 points for rating: a Bayesian average, so 5★ from 3 reviews doesn't beat 4.6★ from 20,000.

## API

`GET /api/products`: `category`, `q`, `source` (`muscleblaze` | `healthkart`), `minRating`, `minPrice`, `maxPrice`, `inStock` (default on, `0` to include out of stock), `group` (default on: one row per product + size, cheapest flavour), `sort` (`value` | `unit` | `price` | `rating` | `discount`), `page`, `limit`.

`POST /api/scrape` runs a scrape. `GET /api/scrape` shows the last run.

## Other stores

| Store         | Status | Why |
| ------------- | ------ | --- |
| MuscleBlaze   | Done   | Public JSON API |
| HealthKart    | Done   | Same API family |
| Amazon.in     | Not built | Bot detection and ToS forbid scraping. The legitimate route is the Product Advertising API (needs an Amazon Associates account). |
| Flipkart      | Not built | Search pages serve a CAPTCHA to scripts. Flipkart's Affiliate API is the legitimate route. |
| Tata 1mg      | Not built | Search pages serve a CAPTCHA to scripts. A headless browser might work but would be fragile. |

Adding a store means writing a fetcher in `src/lib/scraper/sources.ts` that returns variants with a store, price, MRP, stock flag and URL, plus a way to match them to a SKU (for Amazon/Flipkart, by name + size).
