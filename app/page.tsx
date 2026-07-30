import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const steps = [
  {
    n: 1,
    title: "Bob publica un pedido",
    body: "Bob publica el producto o servicio deseado, con el precio en fiat.",
  },
  {
    n: 2,
    title: "Alice lo toma",
    body: "Alguien que quiere adquirir BTC toma el pedido. El BTC equivalente queda bloqueado en escrow.",
  },
  {
    n: 3,
    title: "Alice compra y envía",
    body: "Alice compra el producto con su fiat y lo envía a la dirección que dio Bob (o le entrega el código si es digital).",
  },
  {
    n: 4,
    title: "El BTC se libera",
    body: "Bob confirma que recibió (o se libera automáticamente pasado el timeout). Alice cobra los sats.",
  },
];

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/10 via-background to-background"
        />
        <div className="mx-auto max-w-5xl px-6 pt-20 pb-24 sm:pt-28 sm:pb-32">
          <Badge variant="secondary" className="mb-6">
            Prototipo con BTC simulado · nada de dinero real en riesgo
          </Badge>
          <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05] text-balance max-w-4xl">
            Cambiá BTC por productos reales,{" "}
            <span className="text-primary">sin intermediario de fiat</span>.
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-muted-foreground max-w-2xl leading-relaxed">
            Un marketplace P2P donde se cruzan dos partes:{" "}
            <span className="text-foreground font-medium">
              quien tiene BTC y quiere un producto
            </span>
            , y{" "}
            <span className="text-foreground font-medium">
              quien quiere BTC pagando con dinero fiat
            </span>
            . La plataforma coordina el escrow y libera el BTC cuando el producto
            llega a destino.
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/marketplace"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Ver marketplace →
            </Link>
            <Link
              href="/auth/signup"
              className={buttonVariants({ variant: "default", size: "lg" })}
            >
              Crear cuenta gratis
            </Link>
          </div>
        </div>
      </section>

      {/* Steps */}
      <section className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
        <div className="mb-10">
          <p className="text-sm font-medium text-primary uppercase tracking-wider mb-2">
            Cómo funciona
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-balance">
            Cuatro pasos, escrow automático
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {steps.map((s) => (
            <Card key={s.n} className="card-elevated ring-0">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary text-sm font-semibold tabular-nums">
                    {s.n}
                  </span>
                  <CardTitle className="text-lg">{s.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">{s.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Escrow explain */}
      <section className="mx-auto max-w-5xl px-6 py-16">
        <Card className="card-elevated ring-0 bg-gradient-to-br from-primary/5 to-transparent">
          <CardHeader>
            <p className="text-sm font-medium text-primary uppercase tracking-wider mb-1">
              Escrow
            </p>
            <CardTitle className="text-2xl">
              El BTC no se mueve hasta que llega el producto
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed space-y-3">
            <p>
              Cuando Alice toma un pedido, el BTC equivalente queda bloqueado
              en el wallet de Bob. Se libera cuando el spender confirma la
              recepción o cuando el courier confirma la entrega y pasa el
              timeout sin reclamos.
            </p>
            <p>
              Si hay una disputa, un moderador revisa el caso y decide. El
              spender abre disputa y congela el escrow hasta que se resuelva.
            </p>
          </CardContent>
        </Card>
      </section>

      <footer className="mx-auto max-w-5xl px-6 py-10 border-t text-sm text-muted-foreground">
        comprasbtc — Next.js + Prisma + Neon
      </footer>
    </main>
  );
}
