"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { lockEscrow, releaseEscrow, refundEscrow } from "@/lib/escrow";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// -----------------------------------------------------------------------------
// Take a listing → create Order + lock spender's escrow.
// -----------------------------------------------------------------------------

const takeSchema = z.object({
  listingId: z.string().min(1),
  shippingAddress: z.string().trim().max(500).optional(),
  shippingRecipientName: z.string().trim().max(120).optional(),
});

export type TakeListingState = { error?: string } | undefined;

export async function takeListingAction(
  _prev: TakeListingState,
  formData: FormData
): Promise<TakeListingState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autenticado" };

  const parsed = takeSchema.safeParse({
    listingId: formData.get("listingId"),
    shippingAddress: formData.get("shippingAddress"),
    shippingRecipientName: formData.get("shippingRecipientName"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { listingId, shippingAddress, shippingRecipientName } = parsed.data;

  let orderId: string;
  try {
    orderId = await prisma.$transaction(async (tx) => {
      const listing = await tx.listing.findUnique({
        where: { id: listingId },
      });
      if (!listing) throw new Error("Listing no existe");
      if (listing.status !== "OPEN") throw new Error("Listing no disponible");
      if (listing.expiresAt < new Date()) throw new Error("Listing vencido");
      if (listing.spenderId === session.user!.id)
        throw new Error("No podés tomar tu propio listing");

      if (listing.kind === "PHYSICAL") {
        if (!shippingAddress || shippingAddress.length < 5)
          throw new Error("Falta dirección de envío");
        if (!shippingRecipientName || shippingRecipientName.length < 2)
          throw new Error("Falta nombre del destinatario");
      }

      // Atomic transition OPEN → MATCHED (guards against double-take).
      const upd = await tx.listing.updateMany({
        where: { id: listing.id, status: "OPEN" },
        data: { status: "MATCHED" },
      });
      if (upd.count === 0) throw new Error("Alguien más lo tomó primero");

      const order = await tx.order.create({
        data: {
          listingId: listing.id,
          buyerId: session.user!.id,
          spenderId: listing.spenderId,
          escrowSats: listing.amountSats,
          status: "LOCKED",
          shippingAddress:
            listing.kind === "PHYSICAL" ? shippingAddress ?? null : null,
          shippingRecipientName:
            listing.kind === "PHYSICAL" ? shippingRecipientName ?? null : null,
        },
      });

      await lockEscrow({
        spenderUserId: listing.spenderId,
        orderId: order.id,
        sats: listing.amountSats,
        tx,
      });

      return order.id;
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Error al tomar el listing" };
  }

  revalidatePath("/marketplace");
  revalidatePath(`/listings/${listingId}`);
  redirect(`/orders/${orderId}`);
}

// -----------------------------------------------------------------------------
// Mark as shipped (physical) or deliver digital payload.
// -----------------------------------------------------------------------------

const shipPhysicalSchema = z.object({
  orderId: z.string().min(1),
  trackingCarrier: z.string().trim().min(2).max(60),
  trackingCode: z.string().trim().min(3).max(120),
});

export type ShipState = { error?: string } | undefined;

export async function markShippedAction(
  _prev: ShipState,
  formData: FormData
): Promise<ShipState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autenticado" };

  const parsed = shipPhysicalSchema.safeParse({
    orderId: formData.get("orderId"),
    trackingCarrier: formData.get("trackingCarrier"),
    trackingCode: formData.get("trackingCode"),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { orderId, trackingCarrier, trackingCode } = parsed.data;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { error: "Orden no existe" };
  if (order.buyerId !== session.user.id)
    return { error: "Solo el buyer puede marcar como enviado" };
  if (order.status !== "LOCKED")
    return { error: `No podés subir tracking en estado ${order.status}` };

  await prisma.order.update({
    where: { id: order.id },
    data: {
      trackingCarrier,
      trackingCode,
      shippedAt: new Date(),
      status: "SHIPPED",
    },
  });

  revalidatePath(`/orders/${orderId}`);
  return undefined;
}

const deliverDigitalSchema = z.object({
  orderId: z.string().min(1),
  digitalPayloadEncrypted: z.string().trim().min(10).max(20_000),
});

export async function deliverDigitalAction(
  _prev: ShipState,
  formData: FormData
): Promise<ShipState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autenticado" };

  const parsed = deliverDigitalSchema.safeParse({
    orderId: formData.get("orderId"),
    digitalPayloadEncrypted: formData.get("digitalPayloadEncrypted"),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { orderId, digitalPayloadEncrypted } = parsed.data;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { listing: true },
  });
  if (!order) return { error: "Orden no existe" };
  if (order.buyerId !== session.user.id)
    return { error: "Solo el buyer puede entregar" };
  if (order.listing.kind !== "DIGITAL")
    return { error: "La orden no es digital" };
  if (order.status !== "LOCKED")
    return { error: `No podés entregar en estado ${order.status}` };

  const now = new Date();
  const autoReleaseAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24h

  await prisma.order.update({
    where: { id: order.id },
    data: {
      digitalPayloadEncrypted,
      shippedAt: now,
      deliveredAt: now,
      autoReleaseAt,
      status: "DELIVERED",
    },
  });

  revalidatePath(`/orders/${orderId}`);
  return undefined;
}

// -----------------------------------------------------------------------------
// Spender confirms receipt manually.
// -----------------------------------------------------------------------------

export async function confirmReceivedAction(orderId: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("No autenticado");

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { listing: true },
  });
  if (!order) throw new Error("Orden no existe");
  if (order.spenderId !== session.user.id)
    throw new Error("Solo el spender puede confirmar recepción");
  if (order.status !== "SHIPPED" && order.status !== "DELIVERED")
    throw new Error(`No podés confirmar en estado ${order.status}`);

  await prisma.$transaction(async (tx) => {
    await releaseEscrow({
      orderId: order.id,
      spenderUserId: order.spenderId,
      buyerUserId: order.buyerId,
      sats: order.escrowSats,
      tx,
    });
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "RELEASED",
        deliveredAt: order.deliveredAt ?? new Date(),
      },
    });
    await tx.listing.update({
      where: { id: order.listingId },
      data: { status: "FULFILLED" },
    });
  });

  revalidatePath(`/orders/${orderId}`);
}

// -----------------------------------------------------------------------------
// Buyer cancels while still LOCKED (before shipping).
// -----------------------------------------------------------------------------

export async function cancelBeforeShipAction(orderId: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("No autenticado");

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Orden no existe");
  if (order.buyerId !== session.user.id)
    throw new Error("Solo el buyer puede cancelar antes de enviar");
  if (order.status !== "LOCKED")
    throw new Error("Solo se puede cancelar mientras esté LOCKED");

  await prisma.$transaction(async (tx) => {
    await refundEscrow({
      orderId: order.id,
      spenderUserId: order.spenderId,
      sats: order.escrowSats,
      tx,
    });
    await tx.order.update({
      where: { id: order.id },
      data: { status: "CANCELLED" },
    });
    await tx.listing.update({
      where: { id: order.listingId },
      data: { status: "OPEN" },
    });
  });

  revalidatePath(`/orders/${orderId}`);
}
