import { Prisma } from "@prisma/client";

type Currency = "USD" | "ARS";

const CACHE_TTL_MS = 60_000;
const SATS_PER_BTC = BigInt(100_000_000);

type Cached = { price: number; fetchedAt: number };
const cache = new Map<Currency, Cached>();

const FALLBACK: Record<Currency, number> = {
  USD: 65_000,
  ARS: 65_000 * 1200,
};

/**
 * Returns 1 BTC in the requested currency, with a 60s in-memory cache.
 * Falls back to a rough constant if the API fails — the UI is warned via
 * the `stale` field so the user knows the price wasn't fresh.
 */
export async function getBtcPrice(
  currency: Currency
): Promise<{ price: number; fetchedAt: number; stale: boolean }> {
  const now = Date.now();
  const hit = cache.get(currency);
  if (hit && now - hit.fetchedAt < CACHE_TTL_MS) {
    return { ...hit, stale: false };
  }

  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,ars",
      { next: { revalidate: 60 } }
    );
    if (!res.ok) throw new Error(`coingecko ${res.status}`);
    const data = (await res.json()) as {
      bitcoin?: { usd?: number; ars?: number };
    };
    const price =
      currency === "USD" ? data.bitcoin?.usd : data.bitcoin?.ars;
    if (!price || price <= 0) throw new Error("price missing");
    const entry = { price, fetchedAt: now };
    cache.set(currency, entry);
    return { ...entry, stale: false };
  } catch {
    if (hit) return { ...hit, stale: true };
    return { price: FALLBACK[currency], fetchedAt: now, stale: true };
  }
}

/**
 * Convert a fiat amount to satoshis given the current BTC price in that currency.
 * Uses Prisma.Decimal to avoid float rounding errors.
 */
export function fiatToSats(
  fiat: number | string,
  btcPrice: number
): bigint {
  const fiatD = new Prisma.Decimal(fiat);
  const priceD = new Prisma.Decimal(btcPrice);
  // sats = fiat / price * 1e8
  const sats = fiatD.div(priceD).mul(SATS_PER_BTC.toString()).toFixed(0);
  return BigInt(sats);
}
