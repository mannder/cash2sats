import { describe, it, expect } from "vitest";
import { checkDeliveryStatus } from "@/lib/tracking";

describe("checkDeliveryStatus", () => {
  it("returns 'pending' when there is no code", () => {
    expect(
      checkDeliveryStatus({ carrier: null, code: null, shippedAt: null })
    ).toBe("pending");
  });

  it("recognises the DEV-DELIVERED-NOW convention", () => {
    expect(
      checkDeliveryStatus({
        carrier: "OCA",
        code: "DEV-DELIVERED-NOW-42",
        shippedAt: new Date(),
      })
    ).toBe("delivered");
  });

  it("waits N minutes for DEV-DELIVERED-<N>", () => {
    const now = new Date();
    const shippedRecently = new Date(now.getTime() - 60_000); // 1 min ago
    const shippedLongAgo = new Date(now.getTime() - 6 * 60_000); // 6 min ago

    expect(
      checkDeliveryStatus({
        carrier: "OCA",
        code: "DEV-DELIVERED-5",
        shippedAt: shippedRecently,
      })
    ).toBe("in_transit");

    expect(
      checkDeliveryStatus({
        carrier: "OCA",
        code: "DEV-DELIVERED-5",
        shippedAt: shippedLongAgo,
      })
    ).toBe("delivered");
  });

  it("falls back to 'in_transit' for unknown codes", () => {
    expect(
      checkDeliveryStatus({
        carrier: "OCA",
        code: "RE1234567AR",
        shippedAt: new Date(),
      })
    ).toBe("in_transit");
  });
});
