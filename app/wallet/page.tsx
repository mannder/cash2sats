import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatBtc, formatSats } from "@/lib/format";
import { devTopupAction } from "@/lib/actions/wallet";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function WalletPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin?callbackUrl=/wallet");

  const wallet = await prisma.wallet.findUnique({
    where: { userId: session.user.id },
  });

  if (!wallet) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-12">
        <p>No se encontró tu wallet.</p>
      </main>
    );
  }

  const txs = await prisma.escrowTx.findMany({
    where: {
      OR: [
        { fromWalletId: wallet.id },
        { toWalletId: wallet.id },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { order: { select: { id: true } } },
  });

  const available = wallet.balanceSats;
  const locked = wallet.lockedSats;
  const total = available + locked;
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-primary uppercase tracking-wider mb-1">
          Wallet
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Tu saldo simulado
        </h1>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <BalanceCard
          label="Disponible"
          sats={available}
          hint="Podés respaldar nuevos pedidos"
          highlight
        />
        <BalanceCard
          label="Bloqueado"
          sats={locked}
          hint="Escrow activo en órdenes"
        />
        <BalanceCard label="Total" sats={total} hint="Disponible + bloqueado" />
      </section>

      {isDev && (
        <div className="mb-8">
          <form action={devTopupAction}>
            <Button type="submit" variant="outline" size="lg">
              + Recargar 0.01 BTC (solo dev)
            </Button>
          </form>
        </div>
      )}

      <Card className="card-elevated ring-0">
        <CardHeader>
          <CardTitle className="text-xl">Historial</CardTitle>
          <CardDescription>Últimos 30 movimientos.</CardDescription>
        </CardHeader>
        <CardContent>
          {txs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sin movimientos todavía. Cuando tomes un pedido o alguien tome
              uno tuyo, va a aparecer acá.
            </p>
          ) : (
            <div className="overflow-x-auto -mx-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b">
                    <th className="pb-3 pl-6 font-medium">Fecha</th>
                    <th className="pb-3 font-medium">Tipo</th>
                    <th className="pb-3 font-medium text-right">Sats</th>
                    <th className="pb-3 font-medium pr-6">Orden</th>
                  </tr>
                </thead>
                <tbody>
                  {txs.map((tx) => {
                    const isOutgoing = tx.fromWalletId === wallet.id;
                    return (
                      <tr
                        key={tx.id}
                        className="border-b border-border/60 last:border-0"
                      >
                        <td className="py-3 pl-6 text-muted-foreground">
                          {tx.createdAt.toLocaleString("es-AR")}
                        </td>
                        <td className="py-3">
                          <TxBadge type={tx.type} />
                        </td>
                        <td
                          className={`py-3 text-right tabular-nums font-medium ${
                            isOutgoing
                              ? "text-destructive"
                              : "text-success"
                          }`}
                        >
                          {isOutgoing ? "−" : "+"}
                          {tx.sats.toLocaleString("en-US")}
                        </td>
                        <td className="py-3 pr-6 text-muted-foreground font-mono text-xs">
                          {tx.orderId ? tx.orderId.slice(0, 8) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

function BalanceCard({
  label,
  sats,
  hint,
  highlight = false,
}: {
  label: string;
  sats: bigint;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <Card
      className={`card-elevated ring-0 ${
        highlight ? "bg-gradient-to-br from-primary/5 to-transparent" : ""
      }`}
    >
      <CardHeader>
        <CardDescription className="text-xs uppercase tracking-wider">
          {label}
        </CardDescription>
        <CardTitle className="text-2xl font-mono tabular-nums font-semibold mt-1">
          {formatBtc(sats)}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-xs text-muted-foreground font-mono tabular-nums">
          {formatSats(sats)}
        </div>
        <div className="text-xs text-muted-foreground mt-2">{hint}</div>
      </CardContent>
    </Card>
  );
}

function TxBadge({ type }: { type: string }) {
  const variant =
    type === "LOCK"
      ? "secondary"
      : type === "RELEASE"
      ? "default"
      : type === "REFUND"
      ? "outline"
      : "outline";
  return (
    <Badge variant={variant as "default" | "secondary" | "outline"}>
      {type}
    </Badge>
  );
}
