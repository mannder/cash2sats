"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

const ratingSchema = z.object({
  orderId: z.string().min(1),
  score: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

export type RatingState = { error?: string } | undefined;

export async function submitRatingAction(
  _prev: RatingState,
  formData: FormData
): Promise<RatingState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autenticado" };

  const parsed = ratingSchema.safeParse({
    orderId: formData.get("orderId"),
    score: formData.get("score"),
    comment: formData.get("comment"),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { orderId, score, comment } = parsed.data;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { error: "Orden no existe" };
  if (order.buyerId !== session.user.id && order.spenderId !== session.user.id)
    return { error: "No sos parte de esta orden" };
  if (!["RELEASED", "REFUNDED"].includes(order.status))
    return { error: "Solo podés ratear órdenes terminadas" };

  const toUserId =
    order.buyerId === session.user.id ? order.spenderId : order.buyerId;

  const existing = await prisma.rating.findUnique({
    where: {
      orderId_fromUserId: {
        orderId: order.id,
        fromUserId: session.user.id,
      },
    },
  });
  if (existing) return { error: "Ya rateaste esta orden" };

  await prisma.$transaction(async (tx) => {
    await tx.rating.create({
      data: {
        orderId: order.id,
        fromUserId: session.user!.id,
        toUserId,
        score,
        comment: comment || null,
      },
    });

    const agg = await tx.rating.aggregate({
      where: { toUserId },
      _avg: { score: true },
      _count: { _all: true },
    });

    await tx.user.update({
      where: { id: toUserId },
      data: {
        ratingAvg: agg._avg.score ?? 0,
        ratingCount: agg._count._all,
      },
    });
  });

  revalidatePath(`/orders/${orderId}`);
  return undefined;
}
