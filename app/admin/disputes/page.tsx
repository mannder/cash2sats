import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatBtc, formatFiat } from "@/lib/format";
import ResolveForm from "./resolve-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export default async function AdminDisputesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin?callbackUrl=/admin/disputes");
  if (session.user.role !== "ADMIN") redirect("/");

  const disputes = await prisma.dispute.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      order: {
        include: {
          listing: true,
          buyer: { select: { name: true, email: true } },
          spender: { select: { name: true, email: true } },
        },
      },
      openedBy: { select: { name: true, email: true } },
    },
  });

  const open = disputes.filter((d) => d.status === "OPEN");
  const resolved = disputes.filter((d) => d.status === "RESOLVED");

  return (
    <main className="mx-auto max-w-4xl px-6 py-10 space-y-12">
      <div>
        <p className="text-sm font-medium text-primary uppercase tracking-wider mb-1">
          Admin
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Panel de disputas
        </h1>
      </div>

      <section>
        <h2 className="text-xl font-semibold mb-4">
          Abiertas <span className="text-muted-foreground tabular-nums">({open.length})</span>
        </h2>
        {open.length === 0 ? (
          <Card className="card-elevated ring-0">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Sin disputas abiertas.
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-4">
            {open.map((d) => (
              <li key={d.id}>
                <Card className="card-elevated ring-0 border-l-4 border-l-warning">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          href={`/orders/${d.orderId}`}
                          className="hover:underline"
                        >
                          <CardTitle className="text-base">
                            {d.order.listing.title}
                          </CardTitle>
                        </Link>
                        <CardDescription className="mt-1">
                          Abierta por{" "}
                          <span className="text-foreground">
                            {d.openedBy.name}
                          </span>{" "}
                          ({d.openedBy.email})
                          <br />
                          {d.createdAt.toLocaleString("es-AR")}
                        </CardDescription>
                        <div className="text-xs text-muted-foreground mt-2">
                          Buyer:{" "}
                          <span className="text-foreground">
                            {d.order.buyer.name}
                          </span>{" "}
                          · Spender:{" "}
                          <span className="text-foreground">
                            {d.order.spender.name}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono tabular-nums text-sm">
                          {formatBtc(d.order.escrowSats)}
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {formatFiat(
                            d.order.listing.amountFiat.toString(),
                            d.order.listing.currency
                          )}
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-md border bg-muted/30 p-3 text-sm whitespace-pre-wrap">
                      {d.reason}
                    </div>
                    <Separator className="my-4" />
                    <ResolveForm disputeId={d.id} />
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-4">
          Resueltas <span className="text-muted-foreground tabular-nums">({resolved.length})</span>
        </h2>
        {resolved.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ul className="space-y-2">
            {resolved.map((d) => (
              <li key={d.id}>
                <Link href={`/orders/${d.orderId}`}>
                  <Card className="card-elevated ring-0 hover:shadow-lg transition-shadow">
                    <CardContent className="py-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="font-medium truncate">
                          {d.order.listing.title}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                          <Badge variant="secondary" className="font-normal">
                            {d.resolution}
                          </Badge>
                          <span>{d.resolvedAt?.toLocaleString("es-AR")}</span>
                        </div>
                      </div>
                      <div className="font-mono tabular-nums text-sm shrink-0">
                        {formatBtc(d.order.escrowSats)}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
