const SATS_PER_BTC = BigInt(100_000_000);

export function formatSats(sats: bigint): string {
  return `${sats.toLocaleString("en-US")} sats`;
}

export function satsToBtc(sats: bigint): string {
  const whole = sats / SATS_PER_BTC;
  const frac = sats % SATS_PER_BTC;
  return `${whole}.${frac.toString().padStart(8, "0")}`;
}

export function formatBtc(sats: bigint): string {
  return `${satsToBtc(sats)} BTC`;
}

export function formatFiat(amount: number | string, currency: string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(n);
}
