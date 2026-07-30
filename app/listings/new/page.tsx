import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBtcPrice } from "@/lib/pricing";
import { formatBtc } from "@/lib/format";
import NewListingForm from "./form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function NewListingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin?callbackUrl=/listings/new");

  const wallet = await prisma.wallet.findUnique({
    where: { userId: session.user.id },
  });
  const balance = wallet?.balanceSats ?? BigInt(0);
  const locked = wallet?.lockedSats ?? BigInt(0);
  const available = balance - locked;

  const [usd, ars] = await Promise.all([
    getBtcPrice("USD"),
    getBtcPrice("ARS"),
  ]);

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-primary uppercase tracking-wider mb-1">
          Publicar
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Nuevo pedido
        </h1>
        <p className="text-muted-foreground mt-2">
          Vas a pedir un producto o servicio a cambio de BTC. El monto en BTC
          quedará bloqueado cuando alguien tome tu pedido.
        </p>
      </div>

      <Card className="card-elevated ring-0 mb-6 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <CardDescription className="text-xs uppercase tracking-wider">
            Tu saldo disponible
          </CardDescription>
          <CardTitle className="text-2xl font-mono tabular-nums">
            {formatBtc(available)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground">
            Precio spot BTC — USD:{" "}
            <span className="font-mono tabular-nums text-foreground">
              ${usd.price.toLocaleString("en-US")}
            </span>{" "}
            · ARS:{" "}
            <span className="font-mono tabular-nums text-foreground">
              ${ars.price.toLocaleString("es-AR")}
            </span>
            {(usd.stale || ars.stale) && (
              <span className="text-warning ml-2">(cacheado / stale)</span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="card-elevated ring-0">
        <CardContent className="pt-6">
          <NewListingForm />
        </CardContent>
      </Card>
    </main>
  );
}
