import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class EscrowError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = "EscrowError";
  }
}

type Tx = Prisma.TransactionClient;

/**
 * Move `sats` from spender wallet balance → locked, and record an EscrowTx.
 * Atomic via conditional UPDATE (balanceSats >= sats), so parallel calls
 * cannot double-spend the same balance.
 */
export async function lockEscrow(params: {
  spenderUserId: string;
  orderId: string;
  sats: bigint;
  tx?: Tx;
}) {
  const { spenderUserId, orderId, sats } = params;
  if (sats <= BigInt(0)) throw new EscrowError("INVALID_AMOUNT", "sats must be > 0");

  const run = async (tx: Tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId: spenderUserId },
      select: { id: true },
    });
    if (!wallet) throw new EscrowError("NO_WALLET", "wallet not found");

    const updated = await tx.wallet.updateMany({
      where: { id: wallet.id, balanceSats: { gte: sats } },
      data: {
        balanceSats: { decrement: sats },
        lockedSats: { increment: sats },
      },
    });
    if (updated.count === 0) {
      throw new EscrowError("INSUFFICIENT_BALANCE", "saldo insuficiente");
    }

    await tx.escrowTx.create({
      data: {
        orderId,
        type: "LOCK",
        fromWalletId: wallet.id,
        sats,
      },
    });
  };

  if (params.tx) return run(params.tx);
  return prisma.$transaction(run);
}

/**
 * Release escrow: reduce spender.lockedSats and credit buyer.balanceSats.
 */
export async function releaseEscrow(params: {
  orderId: string;
  spenderUserId: string;
  buyerUserId: string;
  sats: bigint;
  tx?: Tx;
}) {
  const { orderId, spenderUserId, buyerUserId, sats } = params;
  if (sats <= BigInt(0)) throw new EscrowError("INVALID_AMOUNT", "sats must be > 0");

  const run = async (tx: Tx) => {
    const [spenderWallet, buyerWallet] = await Promise.all([
      tx.wallet.findUnique({ where: { userId: spenderUserId }, select: { id: true } }),
      tx.wallet.findUnique({ where: { userId: buyerUserId }, select: { id: true } }),
    ]);
    if (!spenderWallet || !buyerWallet) {
      throw new EscrowError("NO_WALLET", "wallet not found");
    }

    const updated = await tx.wallet.updateMany({
      where: { id: spenderWallet.id, lockedSats: { gte: sats } },
      data: { lockedSats: { decrement: sats } },
    });
    if (updated.count === 0) {
      throw new EscrowError("INSUFFICIENT_LOCKED", "escrow inconsistente");
    }

    await tx.wallet.update({
      where: { id: buyerWallet.id },
      data: { balanceSats: { increment: sats } },
    });

    await tx.escrowTx.create({
      data: {
        orderId,
        type: "RELEASE",
        fromWalletId: spenderWallet.id,
        toWalletId: buyerWallet.id,
        sats,
      },
    });
  };

  if (params.tx) return run(params.tx);
  return prisma.$transaction(run);
}

/**
 * Refund escrow: return spender's locked sats back to their balance.
 */
export async function refundEscrow(params: {
  orderId: string;
  spenderUserId: string;
  sats: bigint;
  tx?: Tx;
}) {
  const { orderId, spenderUserId, sats } = params;
  if (sats <= BigInt(0)) throw new EscrowError("INVALID_AMOUNT", "sats must be > 0");

  const run = async (tx: Tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId: spenderUserId },
      select: { id: true },
    });
    if (!wallet) throw new EscrowError("NO_WALLET", "wallet not found");

    const updated = await tx.wallet.updateMany({
      where: { id: wallet.id, lockedSats: { gte: sats } },
      data: {
        lockedSats: { decrement: sats },
        balanceSats: { increment: sats },
      },
    });
    if (updated.count === 0) {
      throw new EscrowError("INSUFFICIENT_LOCKED", "escrow inconsistente");
    }

    await tx.escrowTx.create({
      data: {
        orderId,
        type: "REFUND",
        toWalletId: wallet.id,
        sats,
      },
    });
  };

  if (params.tx) return run(params.tx);
  return prisma.$transaction(run);
}

/**
 * Dev-only: add fake sats to a wallet.
 */
export async function devTopup(params: { userId: string; sats: bigint; memo?: string }) {
  const { userId, sats, memo } = params;
  if (sats <= BigInt(0)) throw new EscrowError("INVALID_AMOUNT", "sats must be > 0");

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!wallet) throw new EscrowError("NO_WALLET", "wallet not found");

    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balanceSats: { increment: sats } },
    });
    await tx.escrowTx.create({
      data: {
        type: "DEV_TOPUP",
        toWalletId: wallet.id,
        sats,
        memo: memo ?? "dev topup",
      },
    });
  });
}
