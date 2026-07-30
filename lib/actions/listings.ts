"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getBtcPrice, fiatToSats } from "@/lib/pricing";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const createListingSchema = z.object({
  kind: z.enum(["PHYSICAL", "DIGITAL"]),
  title: z.string().trim().min(3, "Título muy corto").max(120),
  description: z.string().trim().min(10, "Descripción muy corta").max(2000),
  productUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine(
      (v) => !v || /^https?:\/\//.test(v),
      "Si ponés link tiene que empezar con http(s)://"
    ),
  amountFiat: z.coerce.number().positive().max(1_000_000),
  currency: z.enum(["USD", "ARS"]),
  shippingCity: z.string().trim().max(80).optional().transform((v) => v || undefined),
  shippingCountry: z.string().trim().max(80).optional().transform((v) => v || undefined),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
});

export type CreateListingState = { error?: string } | undefined;

export async function createListingAction(
  _prev: CreateListingState,
  formData: FormData
): Promise<CreateListingState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "No autenticado" };

  const parsed = createListingSchema.safeParse({
    kind: formData.get("kind"),
    title: formData.get("title"),
    description: formData.get("description"),
    productUrl: formData.get("productUrl"),
    amountFiat: formData.get("amountFiat"),
    currency: formData.get("currency"),
    shippingCity: formData.get("shippingCity"),
    shippingCountry: formData.get("shippingCountry"),
    expiresInDays: formData.get("expiresInDays"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const data = parsed.data;

  const { price } = await getBtcPrice(data.currency);
  const amountSats = fiatToSats(data.amountFiat, price);

  const wallet = await prisma.wallet.findUnique({
    where: { userId: session.user.id },
  });
  if (!wallet) return { error: "Wallet no encontrada" };
  if (wallet.balanceSats < amountSats) {
    return {
      error: "Tu saldo disponible no alcanza para respaldar este pedido",
    };
  }

  const expiresAt = new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000);

  const created = await prisma.listing.create({
    data: {
      spenderId: session.user.id,
      kind: data.kind,
      title: data.title,
      description: data.description,
      productUrl: data.productUrl,
      amountFiat: data.amountFiat,
      currency: data.currency,
      priceBtcSnapshot: price,
      amountSats,
      shippingCity: data.kind === "PHYSICAL" ? data.shippingCity : null,
      shippingCountry: data.kind === "PHYSICAL" ? data.shippingCountry : null,
      expiresAt,
    },
  });

  revalidatePath("/marketplace");
  redirect(`/listings/${created.id}`);
}

export async function cancelListingAction(listingId: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("No autenticado");

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { spenderId: true, status: true },
  });
  if (!listing) throw new Error("Listing no existe");
  if (listing.spenderId !== session.user.id)
    throw new Error("No sos el dueño de este listing");
  if (listing.status !== "OPEN")
    throw new Error("Solo se pueden cancelar listings abiertos");

  await prisma.listing.update({
    where: { id: listingId },
    data: { status: "CANCELLED" },
  });

  revalidatePath("/marketplace");
  revalidatePath(`/listings/${listingId}`);
}
