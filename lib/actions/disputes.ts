"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { releaseEscrow, refundEscrow } from "@/lib/escrow";
import { revalidatePath } from "next/cache";

const openSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(10, "Explicá el motivo").max(2000),
});

export type OpenDisputeState = { error?: string } | undefined;

export async function openDisputeAction(
  _prev: OpenDisputeState,
  formData: FormData
): Promise<OpenDisputeState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autenticado" };

  const parsed = openSchema.safeParse({
    orderId: formData.get("orderId"),
    reason: formData.get("reason"),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { orderId, reason } = parsed.data;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { dispute: true },
  });
  if (!order) return { error: "Orden no existe" };
  if (order.buyerId !== session.user.id && order.spenderId !== session.user.id)
    return { error: "No sos parte de esta orden" };
  if (order.dispute) return { error: "Ya hay una disputa abierta" };
  if (!["LOCKED", "SHIPPED", "DELIVERED"].includes(order.status))
    return { error: `No podés abrir disputa en estado ${order.status}` };

  await prisma.$transaction(async (tx) => {
    await tx.dispute.create({
      data: {
        orderId: order.id,
        openedById: session.user!.id,
        reason,
        status: "OPEN",
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: { status: "DISPUTED" },
    });
  });

  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/admin/disputes");
  return undefined;
}

// -----------------------------------------------------------------------------
// Admin resolution
// -----------------------------------------------------------------------------

const resolveSchema = z.object({
  disputeId: z.string().min(1),
  resolution: z.enum(["RELEASED_TO_BUYER", "REFUNDED_TO_SPENDER"]),
  notes: z.string().trim().max(2000).optional(),
});

export type ResolveState = { error?: string } | undefined;

export async function resolveDisputeAction(
  _prev: ResolveState,
  formData: FormData
): Promise<ResolveState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autenticado" };
  if (session.user.role !== "ADMIN") return { error: "Solo admin" };

  const parsed = resolveSchema.safeParse({
    disputeId: formData.get("disputeId"),
    resolution: formData.get("resolution"),
    notes: formData.get("notes"),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { disputeId, resolution, notes } = parsed.data;

  const dispute = await prisma.dispute.findUnique({
    where: { id: disputeId },
    include: { order: true },
  });
  if (!dispute) return { error: "Disputa no existe" };
  if (dispute.status !== "OPEN")
    return { error: "Disputa ya resuelta" };

  const order = dispute.order;

  await prisma.$transaction(async (tx) => {
    if (resolution === "RELEASED_TO_BUYER") {
      await releaseEscrow({
        orderId: order.id,
        spenderUserId: order.spenderId,
        buyerUserId: order.buyerId,
        sats: order.escrowSats,
        tx,
      });
      await tx.order.update({
        where: { id: order.id },
        data: { status: "RELEASED" },
      });
      await tx.listing.update({
        where: { id: order.listingId },
        data: { status: "FULFILLED" },
      });
    } else {
      await refundEscrow({
        orderId: order.id,
        spenderUserId: order.spenderId,
        sats: order.escrowSats,
        tx,
      });
      await tx.order.update({
        where: { id: order.id },
        data: { status: "REFUNDED" },
      });
      await tx.listing.update({
        where: { id: order.listingId },
        data: { status: "CANCELLED" },
      });
    }

    await tx.dispute.update({
      where: { id: dispute.id },
      data: {
        status: "RESOLVED",
        resolution,
        resolvedById: session.user!.id,
        resolutionNotes: notes,
        resolvedAt: new Date(),
      },
    });
  });

  revalidatePath(`/orders/${order.id}`);
  revalidatePath("/admin/disputes");
  return undefined;
}
