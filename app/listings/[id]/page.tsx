import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBtc, formatFiat } from "@/lib/format";
import CancelListingButton from "./cancel-button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [session, listing] = await Promise.all([
    auth(),
    prisma.listing.findUnique({
      where: { id },
      include: {
        spender: {
          select: { id: true, name: true, ratingAvg: true, ratingCount: true },
        },
        order: { select: { id: true } },
      },
    }),
  ]);

  if (!listing) notFound();

  const isOwner = session?.user?.id === listing.spender.id;
  const expired = listing.expiresAt < new Date();
  const canTake =
    !!session?.user?.id &&
    !isOwner &&
    listing.status === "OPEN" &&
    !expired;

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link
        href="/marketplace"
        className="text-sm text-muted-foreground hover:text-foreground mb-6 inline-block"
      >
        ← Marketplace
      </Link>

      <div className="flex items-start justify-between gap-4 mb-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {listing.title}
        </h1>
        <Badge variant="secondary" className="shrink-0 mt-2">
          {listing.kind === "PHYSICAL" ? "Físico" : "Digital"}
        </Badge>
      </div>

      <div className="text-sm text-muted-foreground mb-8">
        por{" "}
        <span className="text-foreground font-medium">
          {listing.spender.name}
        </span>
        {listing.spender.ratingCount > 0 && (
          <> · ★ {listing.spender.ratingAvg.toFixed(1)} ({listing.spender.ratingCount} ops)</>
        )}
      </div>

      <Card className="card-elevated ring-0 mb-6">
        <CardContent className="py-6">
          <div className="text-4xl font-semibold tabular-nums tracking-tight">
            {formatFiat(listing.amountFiat.toString(), listing.currency)}
          </div>
          <div className="text-sm text-muted-foreground font-mono tabular-nums mt-2">
            ≈ {formatBtc(listing.amountSats)}
          </div>
          <div className="text-xs text-muted-foreground mt-3">
            Precio spot al publicar: 1 BTC ={" "}
            {formatFiat(listing.priceBtcSnapshot.toString(), listing.currency)}
          </div>
        </CardContent>
      </Card>

      <Card className="card-elevated ring-0 mb-6">
        <CardHeader>
          <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground font-medium">
            Descripción
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap leading-relaxed">
            {listing.description}
          </p>

          {listing.productUrl && (
            <>
              <Separator className="my-4" />
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                  Link al producto
                </div>
                <a
                  href={listing.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline text-sm break-all"
                >
                  {listing.productUrl} ↗
                </a>
              </div>
            </>
          )}

          {listing.kind === "PHYSICAL" &&
            (listing.shippingCity || listing.shippingCountry) && (
              <>
                <Separator className="my-4" />
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                    Envío a
                  </div>
                  <p className="text-sm">
                    {[listing.shippingCity, listing.shippingCountry]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              </>
            )}
        </CardContent>
      </Card>

      <div className="text-xs text-muted-foreground mb-8 flex gap-3">
        <span>
          Estado: <span className="font-medium">{listing.status}</span>
        </span>
        <span>·</span>
        <span>
          Vence: {listing.expiresAt.toLocaleString("es-AR")}
        </span>
      </div>

      <div className="flex flex-wrap gap-3">
        {canTake && (
          <Link
            href={`/listings/${listing.id}/take`}
            className={buttonVariants({ variant: "default", size: "lg" })}
          >
            Tomar este pedido
          </Link>
        )}
        {isOwner && listing.status === "OPEN" && (
          <CancelListingButton listingId={listing.id} />
        )}
        {listing.order?.id && (
          <Link
            href={`/orders/${listing.order.id}`}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            Ver orden
          </Link>
        )}
        {!session?.user && (
          <Link
            href={`/auth/signin?callbackUrl=/listings/${listing.id}`}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            Entrar para tomarlo
          </Link>
        )}
      </div>
    </main>
  );
}
