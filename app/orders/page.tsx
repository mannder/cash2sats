import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatBtc, formatFiat } from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

const STATUS_LABEL: Record<string, string> = {
  LOCKED: "Escrow bloqueado",
  SHIPPED: "En tránsito",
  DELIVERED: "Entregado",
  RELEASED: "Completado",
  DISPUTED: "En disputa",
  REFUNDED: "Reembolsado",
  CANCELLED: "Cancelado",
};

const STATUS_VARIANT: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  LOCKED: "secondary",
  SHIPPED: "secondary",
  DELIVERED: "secondary",
  RELEASED: "default",
  DISPUTED: "destructive",
  REFUNDED: "outline",
  CANCELLED: "outline",
};

export default async function OrdersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin?callbackUrl=/orders");

  const [asBuyer, asSpender] = await Promise.all([
    prisma.order.findMany({
      where: { buyerId: session.user.id },
      include: { listing: true, spender: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.findMany({
      where: { spenderId: session.user.id },
      include: { listing: true, buyer: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 space-y-12">
      <div>
        <p className="text-sm font-medium text-primary uppercase tracking-wider mb-1">
          Órdenes
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Mis operaciones</h1>
      </div>

      <section>
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-semibold">Como comprador</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Compraste el producto → cobrás BTC.
            </p>
          </div>
          <div className="text-sm text-muted-foreground tabular-nums">
            {asBuyer.length}
          </div>
        </div>
        {asBuyer.length === 0 ? (
          <Card className="card-elevated ring-0">
            <CardContent className="py-8 text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Todavía no tomaste ningún pedido.
              </p>
              <Link
                href="/marketplace"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Ver marketplace
              </Link>
            </CardContent>
          </Card>
        ) : (
          <ul className="grid gap-3">
            {asBuyer.map((o) => (
              <OrderRow
                key={o.id}
                orderId={o.id}
                title={o.listing.title}
                counterpartyLabel={`de ${o.spender.name}`}
                status={o.status}
                sats={o.escrowSats}
                fiat={o.listing.amountFiat.toString()}
                currency={o.listing.currency}
              />
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-semibold">Como vendedor de BTC</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Pagás con BTC, recibís el producto.
            </p>
          </div>
          <div className="text-sm text-muted-foreground tabular-nums">
            {asSpender.length}
          </div>
        </div>
        {asSpender.length === 0 ? (
          <Card className="card-elevated ring-0">
            <CardContent className="py-8 text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Todavía nadie tomó tus pedidos.
              </p>
              <Link
                href="/listings/new"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                Publicar pedido
              </Link>
            </CardContent>
          </Card>
        ) : (
          <ul className="grid gap-3">
            {asSpender.map((o) => (
              <OrderRow
                key={o.id}
                orderId={o.id}
                title={o.listing.title}
                counterpartyLabel={`tomado por ${o.buyer.name}`}
                status={o.status}
                sats={o.escrowSats}
                fiat={o.listing.amountFiat.toString()}
                currency={o.listing.currency}
              />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function OrderRow({
  orderId,
  title,
  counterpartyLabel,
  status,
  sats,
  fiat,
  currency,
}: {
  orderId: string;
  title: string;
  counterpartyLabel: string;
  status: string;
  sats: bigint;
  fiat: string;
  currency: string;
}) {
  return (
    <li>
      <Link href={`/orders/${orderId}`} className="block group">
        <Card className="card-elevated ring-0 transition-all group-hover:shadow-lg">
          <CardContent className="py-4 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="font-medium truncate">{title}</div>
              <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
                <span>{counterpartyLabel}</span>
                <span>·</span>
                <Badge
                  variant={STATUS_VARIANT[status] ?? "outline"}
                  className="font-normal"
                >
                  {STATUS_LABEL[status] ?? status}
                </Badge>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-sm font-mono tabular-nums">
                {formatBtc(sats)}
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                {formatFiat(fiat, currency)}
              </div>
            </div>
          </CardContent>
        </Card>
      </Link>
    </li>
  );
}
