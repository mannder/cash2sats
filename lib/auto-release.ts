import { prisma } from "@/lib/prisma";
import { releaseEscrow } from "@/lib/escrow";
import { checkDeliveryStatus } from "@/lib/tracking";

const PHYSICAL_HOLDBACK_MS = 72 * 60 * 60 * 1000; // 72h después de delivered

export type TickReport = {
  checkedDeliveries: number;
  markedDelivered: number;
  released: number;
  errors: string[];
};

/**
 * Sweep 1: for SHIPPED physical orders, poll the tracking stub.
 * If the courier says "delivered", flip status to DELIVERED and set
 * autoReleaseAt = now + 72h.
 */
async function sweepDeliveries(): Promise<{ checked: number; markedDelivered: number }> {
  const shipped = await prisma.order.findMany({
    where: {
      status: "SHIPPED",
      listing: { kind: "PHYSICAL" },
    },
    select: {
      id: true,
      trackingCarrier: true,
      trackingCode: true,
      shippedAt: true,
    },
    take: 200,
  });

  let markedDelivered = 0;
  for (const o of shipped) {
    const status = checkDeliveryStatus({
      carrier: o.trackingCarrier,
      code: o.trackingCode,
      shippedAt: o.shippedAt,
    });
    if (status === "delivered") {
      const now = new Date();
      await prisma.order.update({
        where: { id: o.id },
        data: {
          status: "DELIVERED",
          deliveredAt: now,
          autoReleaseAt: new Date(now.getTime() + PHYSICAL_HOLDBACK_MS),
        },
      });
      markedDelivered++;
    }
  }

  return { checked: shipped.length, markedDelivered };
}

/**
 * Sweep 2: for DELIVERED orders whose autoReleaseAt is in the past and that
 * have no open dispute, release the escrow to the buyer.
 */
async function sweepAutoReleases(): Promise<{ released: number; errors: string[] }> {
  const due = await prisma.order.findMany({
    where: {
      status: "DELIVERED",
      autoReleaseAt: { lte: new Date() },
      dispute: null,
    },
    take: 200,
  });

  const errors: string[] = [];
  let released = 0;

  for (const o of due) {
    try {
      await prisma.$transaction(async (tx) => {
        await releaseEscrow({
          orderId: o.id,
          spenderUserId: o.spenderId,
          buyerUserId: o.buyerId,
          sats: o.escrowSats,
          tx,
        });
        await tx.order.update({
          where: { id: o.id },
          data: { status: "RELEASED" },
        });
        await tx.listing.update({
          where: { id: o.listingId },
          data: { status: "FULFILLED" },
        });
      });
      released++;
    } catch (e) {
      errors.push(`${o.id}: ${e instanceof Error ? e.message : "unknown"}`);
    }
  }

  return { released, errors };
}

export async function tick(): Promise<TickReport> {
  const [d, r] = await Promise.all([sweepDeliveries(), sweepAutoReleases()]);
  return {
    checkedDeliveries: d.checked,
    markedDelivered: d.markedDelivered,
    released: r.released,
    errors: r.errors,
  };
}
