import { MongoClient, type Db } from "mongodb";
import type { Product, ProductLine, ScrapeRun } from "./types";

const uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017";
const dbName = process.env.MONGODB_DB ?? "getyourprotein";

// Reuse one client across hot reloads in dev.
const g = globalThis as unknown as { _mongo?: Promise<MongoClient> };

export function getClient(): Promise<MongoClient> {
  if (!g._mongo) g._mongo = new MongoClient(uri).connect();
  return g._mongo;
}

export async function getDb(): Promise<Db> {
  return (await getClient()).db(dbName);
}

export async function collections() {
  const db = await getDb();
  return {
    products: db.collection<Product>("products"),
    lines: db.collection<ProductLine>("lines"),
    runs: db.collection<ScrapeRun>("scrape_runs"),
  };
}
