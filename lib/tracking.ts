/**
 * Tracking stub.
 *
 * In production this would call a real courier API (OCA, Correo Argentino,
 * AfterShip, etc). For the MVP we use a naive convention on the tracking
 * code so the flow can be exercised end-to-end in dev.
 *
 * Convention:
 *   - Codes starting with "DEV-DELIVERED-NOW"   → delivered immediately
 *   - Codes starting with "DEV-DELIVERED-<mins>" → delivered after N minutes since shipping
 *   - Codes starting with "DEV-IN-TRANSIT"      → stays in transit forever
 *   - Everything else                            → still in transit
 */

export type DeliveryStatus = "pending" | "in_transit" | "delivered";

export function checkDeliveryStatus(params: {
  carrier: string | null;
  code: string | null;
  shippedAt: Date | null;
}): DeliveryStatus {
  const { code, shippedAt } = params;
  if (!code) return "pending";

  const upper = code.trim().toUpperCase();

  if (upper.startsWith("DEV-DELIVERED-NOW")) return "delivered";

  const match = upper.match(/^DEV-DELIVERED-(\d+)/);
  if (match && shippedAt) {
    const mins = Number(match[1]);
    const readyAt = new Date(shippedAt.getTime() + mins * 60_000);
    return new Date() >= readyAt ? "delivered" : "in_transit";
  }

  if (upper.startsWith("DEV-IN-TRANSIT")) return "in_transit";

  return "in_transit";
}
