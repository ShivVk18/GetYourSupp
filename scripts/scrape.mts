// Usage: npm run scrape
import { getClient } from "../src/lib/db";
import { runScrape } from "../src/lib/scraper/run";

const result = await runScrape((m) => console.log(m));
console.log("\n" + JSON.stringify(result, null, 2));
await (await getClient()).close();
