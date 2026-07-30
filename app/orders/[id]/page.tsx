import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBtc, formatFiat } from "@/lib/format";
import OrderActions from "./actions";
import DisputeSection from "./dispute-section";
import RatingSection from "./rating-section";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const STATUS_LABEL: Record<string, string> = {
  LOCKED: "Escrow bloqueado",
  SHIPPED: "En tránsito",
  DELIVERED: "Entregado — esperando confirmación",
  RELEASED: "Completado",
  DISPUTED: "En disputa",
  REFUNDED: "Reembolsado",
  CANCELLED: "Cancelado",
};

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  LOCKED: "secondary",
  SHIPPED: "secondary",
  DELIVERED: "secondary",
  RELEASED: "default",
  DISPUTED: "destructive",
  REFUNDED: "outline",
  CANCELLED: "outline",
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/auth/signin?callbackUrl=/orders/${id}`);

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      listing: true,
      spender: { select: { id: true, name: true } },
      buyer: { select: { id: true, name: true } },
      dispute: true,
      ratings: {
        include: { fromUser: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!order) notFound();

  const uid = session.user.id;
  const isBuyer = order.buyerId === uid;
  const isSpender = order.spenderId === uid;
  if (!isBuyer && !isSpender) redirect("/orders");

  const role = isBuyer ? "buyer" : "spender";
  const counterparty = isBuyer ? order.spender : order.buyer;

  const canRate = order.status === "RELEASED" || order.status === "REFUNDED";
  const alreadyRated = order.ratings.some((r) => r.fromUserId === uid);
  const ratingsProps = order.ratings.map((r) => ({
    id: r.id,
    fromUserName: r.fromUser.name,
    score: r.score,
    comment: r.comment,
    createdAt: r.createdAt,
  }));

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link
        href="/orders"
        className="text-sm text-muted-foreground hover:text-foreground mb-6 inline-block"
      >
        ← Mis órdenes
      </Link>

      <div className="mb-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            {order.listing.title}
          </h1>
          <Badge
            variant={STATUS_VARIANT[order.status] ?? "outline"}
            className="shrink-0 mt-1"
          >
            {STATUS_LABEL[order.status] ?? order.status}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Tu rol:{" "}
          <span className="text-foreground font-medium">
            {isBuyer ? "Comprador (cobrás BTC)" : "Spender (pagás BTC)"}
          </span>
          {" · "}Contraparte:{" "}
          <span className="text-foreground font-medium">{counterparty.name}</span>
        </p>
      </div>

      <Card className="card-elevated ring-0 mb-6">
        <CardContent className="py-6 grid grid-cols-2 gap-6">
          <div>
            <CardDescription className="text-xs uppercase tracking-wider mb-1">
              Escrow
            </CardDescription>
            <div className="text-2xl font-mono tabular-nums font-semibold">
              {formatBtc(order.escrowSats)}
            </div>
            <div className="text-xs text-muted-foreground tabular-nums mt-1">
              ≈ {formatFiat(order.listing.amountFiat.toString(), order.listing.currency)}
            </div>
          </div>
          <div>
            <CardDescription className="text-xs uppercase tracking-wider mb-1">
              Tipo
            </CardDescription>
            <div className="text-lg font-medium">
              {order.listing.kind === "PHYSICAL" ? "Físico" : "Digital"}
            </div>
            {order.autoReleaseAt &&
              (order.status === "SHIPPED" || order.status === "DELIVERED") && (
                <div className="text-xs text-muted-foreground mt-1">
                  Auto-release: {order.autoReleaseAt.toLocaleString("es-AR")}
                </div>
              )}
          </div>
        </CardContent>
      </Card>

      {order.listing.kind === "PHYSICAL" && order.shippingAddress && isBuyer && (
        <Card className="card-elevated ring-0 mb-6">
          <CardHeader>
            <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground font-medium">
              Enviar el producto a
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-medium">{order.shippingRecipientName}</div>
            <div className="text-sm text-muted-foreground whitespace-pre-wrap mt-1">
              {order.shippingAddress}
            </div>
          </CardContent>
        </Card>
      )}

      {order.trackingCode && (
        <Card className="card-elevated ring-0 mb-6">
          <CardHeader>
            <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground font-medium">
              Tracking
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <div>
              {order.trackingCarrier} —{" "}
              <span className="font-mono">{order.trackingCode}</span>
            </div>
            {order.shippedAt && (
              <div className="text-xs text-muted-foreground mt-1">
                Enviado: {order.shippedAt.toLocaleString("es-AR")}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {order.digitalPayloadEncrypted && (
        <Card className="card-elevated ring-0 mb-6">
          <CardHeader>
            <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground font-medium">
              Contenido digital
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border bg-muted/40 p-3 font-mono text-xs whitespace-pre-wrap break-all max-h-40 overflow-auto">
              {order.digitalPayloadEncrypted}
            </div>
            {isBuyer && (
              <p className="text-xs text-muted-foreground mt-2">
                El spender ve este mismo texto. En un MVP con cifrado E2E
                real, este contenido estaría cifrado con una clave que solo
                el spender pueda abrir.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="my-6">
        <OrderActions
          orderId={order.id}
          role={role}
          status={order.status}
          kind={order.listing.kind}
        />
      </div>

      <Separator className="my-8" />

      <div className="space-y-8">
        <DisputeSection
          orderId={order.id}
          status={order.status}
          isParty={isBuyer || isSpender}
          dispute={
            order.dispute
              ? {
                  reason: order.dispute.reason,
                  status: order.dispute.status,
                  resolution: order.dispute.resolution,
                  createdAt: order.dispute.createdAt,
                  resolvedAt: order.dispute.resolvedAt,
                }
              : null
          }
        />

        <RatingSection
          orderId={order.id}
          canRate={canRate}
          alreadyRated={alreadyRated}
          ratings={ratingsProps}
        />
      </div>
    </main>
  );
}
