import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatBtc, formatFiat } from "@/lib/format";
import type { Prisma } from "@prisma/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type SearchParams = {
  kind?: string;
  currency?: string;
  q?: string;
};

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const kind = sp.kind === "PHYSICAL" || sp.kind === "DIGITAL" ? sp.kind : undefined;
  const currency =
    sp.currency === "USD" || sp.currency === "ARS" ? sp.currency : undefined;
  const q = sp.q?.trim() || undefined;

  const where: Prisma.ListingWhereInput = {
    status: "OPEN",
    expiresAt: { gt: new Date() },
    ...(kind && { kind }),
    ...(currency && { currency }),
    ...(q && {
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ],
    }),
  };

  const listings = await prisma.listing.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 60,
    include: {
      spender: { select: { name: true, ratingAvg: true, ratingCount: true } },
    },
  });

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-sm font-medium text-primary uppercase tracking-wider mb-1">
            Marketplace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Pedidos abiertos
          </h1>
          <p className="text-muted-foreground mt-2">
            Alguien te paga en BTC si le comprás lo que necesita.
          </p>
        </div>
        <Link
          href="/listings/new"
          className={buttonVariants({ variant: "default", size: "lg" })}
        >
          Publicar pedido
        </Link>
      </div>

      <form className="mb-8 grid grid-cols-1 md:grid-cols-[1fr_auto_auto_auto] gap-2">
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Buscar por título o descripción…"
        />
        <select
          name="kind"
          defaultValue={kind ?? ""}
          className="h-8 px-3 rounded-lg border border-border bg-background text-sm"
        >
          <option value="">Todos los tipos</option>
          <option value="PHYSICAL">Físico</option>
          <option value="DIGITAL">Digital</option>
        </select>
        <select
          name="currency"
          defaultValue={currency ?? ""}
          className="h-8 px-3 rounded-lg border border-border bg-background text-sm"
        >
          <option value="">Cualquier moneda</option>
          <option value="USD">USD</option>
          <option value="ARS">ARS</option>
        </select>
        <Button type="submit" variant="outline" size="lg">
          Filtrar
        </Button>
      </form>

      {listings.length === 0 ? (
        <Card className="card-elevated ring-0">
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground mb-4">
              No hay pedidos abiertos con esos filtros.
            </p>
            <Link
              href="/listings/new"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Publicar el primero
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <li key={l.id}>
              <Link href={`/listings/${l.id}`} className="block h-full group">
                <Card className="card-elevated ring-0 h-full transition-all group-hover:scale-[1.01] group-hover:shadow-lg">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base leading-snug line-clamp-2">
                        {l.title}
                      </CardTitle>
                      <Badge variant="secondary" className="shrink-0">
                        {l.kind === "PHYSICAL" ? "Físico" : "Digital"}
                      </Badge>
                    </div>
                    <CardDescription className="line-clamp-2 mt-2">
                      {l.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto space-y-1">
                    <div className="text-2xl font-semibold tabular-nums tracking-tight">
                      {formatFiat(l.amountFiat.toString(), l.currency)}
                    </div>
                    <div className="text-xs font-mono text-muted-foreground tabular-nums">
                      ≈ {formatBtc(l.amountSats)}
                    </div>
                    <div className="text-xs text-muted-foreground pt-3 border-t border-border/60 mt-3">
                      por {l.spender.name}
                      {l.spender.ratingCount > 0 && (
                        <> · ★ {l.spender.ratingAvg.toFixed(1)} ({l.spender.ratingCount})</>
                      )}
                      {l.kind === "PHYSICAL" && l.shippingCity && (
                        <> · envía a {l.shippingCity}</>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
