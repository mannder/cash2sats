import Link from "next/link";
import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatBtc, formatFiat } from "@/lib/format";
import TakeForm from "./form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function TakeListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/auth/signin?callbackUrl=/listings/${id}/take`);

  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      spender: { select: { id: true, name: true } },
    },
  });
  if (!listing) notFound();

  if (listing.spenderId === session.user.id) redirect(`/listings/${id}`);
  if (listing.status !== "OPEN") redirect(`/listings/${id}`);

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <Link
        href={`/listings/${id}`}
        className="text-sm text-muted-foreground hover:text-foreground mb-6 inline-block"
      >
        ← Volver al listing
      </Link>

      <div className="mb-8">
        <p className="text-sm font-medium text-primary uppercase tracking-wider mb-1">
          Tomar pedido
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Confirmá la operación
        </h1>
        <p className="text-muted-foreground mt-2">
          Al confirmar te comprometés a comprar y entregar el producto. El BTC
          acordado quedará bloqueado en el wallet de{" "}
          <span className="text-foreground font-medium">
            {listing.spender.name}
          </span>{" "}
          hasta que confirme la recepción (o pase el timeout).
        </p>
      </div>

      <Card className="card-elevated ring-0 mb-6 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <CardTitle className="text-lg">{listing.title}</CardTitle>
            <Badge variant="secondary">
              {listing.kind === "PHYSICAL" ? "Físico" : "Digital"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <CardDescription className="text-xs uppercase tracking-wider mb-1">
              Vas a cobrar
            </CardDescription>
            <div className="text-2xl font-mono tabular-nums font-semibold">
              {formatBtc(listing.amountSats)}
            </div>
          </div>
          <div>
            <CardDescription className="text-xs uppercase tracking-wider mb-1">
              Vas a pagar (fiat, en la tienda que elijas)
            </CardDescription>
            <div className="text-xl tabular-nums font-medium">
              {formatFiat(listing.amountFiat.toString(), listing.currency)}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="card-elevated ring-0">
        <CardContent className="pt-6">
          <TakeForm listingId={listing.id} kind={listing.kind} />
        </CardContent>
      </Card>
    </main>
  );
}
