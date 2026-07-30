"use client";

import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markShippedAction,
  deliverDigitalAction,
  confirmReceivedAction,
  cancelBeforeShipAction,
  type ShipState,
} from "@/lib/actions/orders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Props = {
  orderId: string;
  role: "buyer" | "spender";
  status: string;
  kind: "PHYSICAL" | "DIGITAL";
};

export default function OrderActions({ orderId, role, status, kind }: Props) {
  if (role === "buyer") {
    if (status === "LOCKED") {
      return (
        <div className="space-y-4">
          {kind === "PHYSICAL" ? (
            <ShipForm orderId={orderId} />
          ) : (
            <DigitalForm orderId={orderId} />
          )}
          <CancelButton orderId={orderId} />
        </div>
      );
    }
    if (status === "SHIPPED") {
      return (
        <InfoNote>
          El producto está en tránsito. Esperá que el spender confirme la recepción.
        </InfoNote>
      );
    }
    if (status === "DELIVERED") {
      return (
        <InfoNote>
          Entrega registrada. El escrow se liberará automáticamente cuando
          llegue el timeout si el spender no abre disputa.
        </InfoNote>
      );
    }
  }

  if (role === "spender") {
    if (status === "LOCKED") {
      return (
        <InfoNote>
          Escrow bloqueado. Esperando que el comprador te avise que envió o
          entregó el producto.
        </InfoNote>
      );
    }
    if (status === "SHIPPED" || status === "DELIVERED") {
      return <ConfirmReceivedButton orderId={orderId} />;
    }
  }

  return null;
}

function InfoNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function ShipForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState<ShipState, FormData>(
    markShippedAction,
    undefined
  );
  return (
    <Card className="card-elevated ring-0">
      <CardHeader>
        <CardTitle className="text-base">Marcar como enviado</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Subí el tracking cuando la tienda te dé el número. Podés usar el
            mock <code className="text-foreground bg-muted px-1 rounded">DEV-DELIVERED-NOW</code>{" "}
            para probar el auto-release instantáneo (al correr el cron).
          </p>
          <input type="hidden" name="orderId" value={orderId} />
          <div className="space-y-1.5">
            <Label htmlFor="trackingCarrier">Courier</Label>
            <Input
              id="trackingCarrier"
              name="trackingCarrier"
              required
              placeholder="OCA, Correo Argentino, USPS…"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="trackingCode">Código de tracking</Label>
            <Input
              id="trackingCode"
              name="trackingCode"
              required
              className="font-mono"
            />
          </div>
          {state?.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" disabled={pending} size="lg">
            {pending ? "Guardando…" : "Marcar como enviado"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function DigitalForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState<ShipState, FormData>(
    deliverDigitalAction,
    undefined
  );
  return (
    <Card className="card-elevated ring-0">
      <CardHeader>
        <CardTitle className="text-base">Entregar contenido digital</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Pegá el código, credencial o link. En este MVP el texto queda visible;
            en producción se cifraría con la clave pública del spender.
          </p>
          <input type="hidden" name="orderId" value={orderId} />
          <div className="space-y-1.5">
            <Label htmlFor="digitalPayloadEncrypted">Contenido a entregar</Label>
            <Textarea
              id="digitalPayloadEncrypted"
              name="digitalPayloadEncrypted"
              required
              rows={5}
              minLength={10}
              className="font-mono text-sm"
            />
          </div>
          {state?.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" disabled={pending} size="lg">
            {pending ? "Entregando…" : "Entregar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ConfirmReceivedButton({ orderId }: { orderId: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <Card className="card-elevated ring-0 bg-gradient-to-br from-primary/5 to-transparent">
      <CardContent className="py-5 space-y-3">
        <p className="text-sm text-muted-foreground">
          Al confirmar recibido, el escrow se libera al comprador
          inmediatamente.
        </p>
        <Button
          type="button"
          disabled={pending}
          size="lg"
          onClick={() => {
            if (!confirm("¿Confirmás que ya recibiste el producto?")) return;
            startTransition(async () => {
              await confirmReceivedAction(orderId);
              router.refresh();
            });
          }}
        >
          {pending ? "Liberando…" : "Confirmar recibido y liberar BTC"}
        </Button>
      </CardContent>
    </Card>
  );
}

function CancelButton({ orderId }: { orderId: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="ghost"
      size="lg"
      disabled={pending}
      onClick={() => {
        if (!confirm("¿Cancelás la orden? Se devolverá el BTC al spender."))
          return;
        startTransition(async () => {
          await cancelBeforeShipAction(orderId);
          router.refresh();
        });
      }}
    >
      {pending ? "Cancelando…" : "Cancelar orden"}
    </Button>
  );
}
