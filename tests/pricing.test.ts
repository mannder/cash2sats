import { describe, it, expect } from "vitest";
import { fiatToSats } from "@/lib/pricing";

describe("fiatToSats", () => {
  it("converts USD to sats using integer arithmetic", () => {
    // 65 USD / 65_000 USD/BTC = 0.001 BTC = 100_000 sats
    expect(fiatToSats(65, 65_000)).toBe(BigInt(100_000));
  });

  it("handles small fractions without float drift", () => {
    // 1 USD / 65_000 USD/BTC = 0.00001538... BTC = 1538 sats (truncated)
    const sats = fiatToSats(1, 65_000);
    expect(sats).toBe(BigInt(1538));
  });

  it("handles large amounts", () => {
    // 1_000_000 USD / 65_000 = 15.384... BTC ≈ 1_538_461_538 sats
    expect(fiatToSats(1_000_000, 65_000)).toBe(BigInt(1_538_461_538));
  });

  it("accepts fiat as a string (from FormData)", () => {
    expect(fiatToSats("65", 65_000)).toBe(BigInt(100_000));
  });
});
