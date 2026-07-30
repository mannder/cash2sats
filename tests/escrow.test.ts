import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Escrow lock/release/refund tests.
 *
 * The escrow module hits the DB through Prisma. To keep tests fast and
 * hermetic we mock Prisma with an in-memory fake wallet, letting us assert:
 *  - the invariant balance + locked stays constant during lock/release/refund
 *  - insufficient balance throws INSUFFICIENT_BALANCE
 *  - two concurrent locks over the same wallet can't overspend
 */

type FakeWallet = { id: string; userId: string; balanceSats: bigint; lockedSats: bigint };

const state = vi.hoisted(() => {
  const wallets = new Map<string, FakeWallet>();
  const escrowTxs: unknown[] = [];

  const walletApi = {
    findUnique: async ({ where }: { where: { userId?: string; id?: string } }) => {
      for (const w of wallets.values()) {
        if (where.userId && w.userId === where.userId) return w;
        if (where.id && w.id === where.id) return w;
      }
      return null;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: { id: string; balanceSats?: { gte: bigint }; lockedSats?: { gte: bigint } };
      data: {
        balanceSats?: { increment?: bigint; decrement?: bigint };
        lockedSats?: { increment?: bigint; decrement?: bigint };
      };
    }) => {
      const w = wallets.get(where.id);
      if (!w) return { count: 0 };
      if (where.balanceSats?.gte !== undefined && w.balanceSats < where.balanceSats.gte)
        return { count: 0 };
      if (where.lockedSats?.gte !== undefined && w.lockedSats < where.lockedSats.gte)
        return { count: 0 };

      if (data.balanceSats?.decrement) w.balanceSats -= data.balanceSats.decrement;
      if (data.balanceSats?.increment) w.balanceSats += data.balanceSats.increment;
      if (data.lockedSats?.decrement) w.lockedSats -= data.lockedSats.decrement;
      if (data.lockedSats?.increment) w.lockedSats += data.lockedSats.increment;

      return { count: 1 };
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: {
        balanceSats?: { increment?: bigint; decrement?: bigint };
        lockedSats?: { increment?: bigint; decrement?: bigint };
      };
    }) => {
      const w = wallets.get(where.id);
      if (!w) throw new Error("wallet not found");
      if (data.balanceSats?.decrement) w.balanceSats -= data.balanceSats.decrement;
      if (data.balanceSats?.increment) w.balanceSats += data.balanceSats.increment;
      if (data.lockedSats?.decrement) w.lockedSats -= data.lockedSats.decrement;
      if (data.lockedSats?.increment) w.lockedSats += data.lockedSats.increment;
      return w;
    },
  };

  const escrowApi = {
    create: async ({ data }: { data: unknown }) => {
      escrowTxs.push(data);
      return data;
    },
  };

  return { wallets, escrowTxs, walletApi, escrowApi };
});

vi.mock("@/lib/prisma", () => {
  const fakeTx = { wallet: state.walletApi, escrowTx: state.escrowApi };
  return {
    prisma: {
      wallet: state.walletApi,
      escrowTx: state.escrowApi,
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    },
  };
});

import { lockEscrow, releaseEscrow, refundEscrow, EscrowError } from "@/lib/escrow";

function addWallet(w: FakeWallet) {
  state.wallets.set(w.id, w);
}

describe("escrow", () => {
  beforeEach(() => {
    state.wallets.clear();
    state.escrowTxs.length = 0;
  });

  it("lock decreases balance and increases locked by the same amount", async () => {
    addWallet({ id: "w1", userId: "spender", balanceSats: BigInt(1000), lockedSats: BigInt(0) });

    await lockEscrow({ spenderUserId: "spender", orderId: "o1", sats: BigInt(400) });

    const w = state.wallets.get("w1")!;
    expect(w.balanceSats).toBe(BigInt(600));
    expect(w.lockedSats).toBe(BigInt(400));
    expect(w.balanceSats + w.lockedSats).toBe(BigInt(1000));
  });

  it("lock rejects when balance is insufficient", async () => {
    addWallet({ id: "w1", userId: "spender", balanceSats: BigInt(100), lockedSats: BigInt(0) });

    await expect(
      lockEscrow({ spenderUserId: "spender", orderId: "o1", sats: BigInt(500) })
    ).rejects.toThrow(EscrowError);
  });

  it("release moves locked from spender to buyer balance, preserving total", async () => {
    addWallet({ id: "wS", userId: "spender", balanceSats: BigInt(600), lockedSats: BigInt(400) });
    addWallet({ id: "wB", userId: "buyer", balanceSats: BigInt(0), lockedSats: BigInt(0) });

    await releaseEscrow({
      orderId: "o1",
      spenderUserId: "spender",
      buyerUserId: "buyer",
      sats: BigInt(400),
    });

    const s = state.wallets.get("wS")!;
    const b = state.wallets.get("wB")!;
    expect(s.lockedSats).toBe(BigInt(0));
    expect(s.balanceSats).toBe(BigInt(600));
    expect(b.balanceSats).toBe(BigInt(400));
    expect(s.balanceSats + s.lockedSats + b.balanceSats + b.lockedSats).toBe(BigInt(1000));
  });

  it("refund returns locked back to spender balance", async () => {
    addWallet({ id: "wS", userId: "spender", balanceSats: BigInt(600), lockedSats: BigInt(400) });

    await refundEscrow({
      orderId: "o1",
      spenderUserId: "spender",
      sats: BigInt(400),
    });

    const s = state.wallets.get("wS")!;
    expect(s.lockedSats).toBe(BigInt(0));
    expect(s.balanceSats).toBe(BigInt(1000));
  });

  it("two concurrent locks on the same wallet — only one wins when they'd overspend", async () => {
    addWallet({ id: "wS", userId: "spender", balanceSats: BigInt(1000), lockedSats: BigInt(0) });

    const results = await Promise.allSettled([
      lockEscrow({ spenderUserId: "spender", orderId: "oA", sats: BigInt(600) }),
      lockEscrow({ spenderUserId: "spender", orderId: "oB", sats: BigInt(600) }),
    ]);

    const successes = results.filter((r) => r.status === "fulfilled").length;
    const failures = results.filter((r) => r.status === "rejected").length;
    expect(successes).toBe(1);
    expect(failures).toBe(1);

    const w = state.wallets.get("wS")!;
    expect(w.balanceSats + w.lockedSats).toBe(BigInt(1000));
    expect(w.lockedSats).toBe(BigInt(600));
  });
});
