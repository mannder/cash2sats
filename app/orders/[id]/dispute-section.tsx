"use client";

import { useActionState, useState } from "react";
import { openDisputeAction, type OpenDisputeState } from "@/lib/actions/disputes";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Props = {
  orderId: string;
  status: string;
  isParty: boolean;
  dispute:
    | {
        reason: string;
        status: string;
        resolution: string | null;
        createdAt: Date;
        resolvedAt: Date | null;
      }
    | null;
};

const CAN_OPEN = ["LOCKED", "SHIPPED", "DELIVERED"];

export default function DisputeSection({
  orderId,
  status,
  isParty,
  dispute,
}: Props) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<OpenDisputeState, FormData>(
    openDisputeAction,
    undefined
  );

  if (dispute) {
    return (
      <Card className="card-elevated ring-0 border-l-4 border-l-warning">
        <CardContent className="py-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm uppercase tracking-wider font-medium text-warning">
              Disputa
            </h2>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{dispute.status}</Badge>
              {dispute.resolution && (
                <Badge variant="secondary">{dispute.resolution}</Badge>
              )}
            </div>
          </div>
          <div className="text-xs text-muted-foreground">
            Abierta {dispute.createdAt.toLocaleString("es-AR")}
            {dispute.resolvedAt &&
              ` · Resuelta ${dispute.resolvedAt.toLocaleString("es-AR")}`}
          </div>
          <p className="text-sm whitespace-pre-wrap">{dispute.reason}</p>
        </CardContent>
      </Card>
    );
  }

  if (!isParty || !CAN_OPEN.includes(status)) return null;

  return (
    <section>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-sm text-destructive hover:underline"
        >
          Abrir disputa
        </button>
      ) : (
        <Card className="card-elevated ring-0 border-l-4 border-l-destructive">
          <CardContent className="py-5">
            <form action={action} className="space-y-3">
              <h2 className="text-base font-semibold">Abrir disputa</h2>
              <p className="text-xs text-muted-foreground">
                El escrow queda congelado hasta que un admin resuelva.
              </p>
              <input type="hidden" name="orderId" value={orderId} />
              <Textarea
                name="reason"
                required
                minLength={10}
                rows={4}
                placeholder="Describí qué pasó (ej: no me llegó el producto, el código no funciona…)"
              />
              {state?.error && (
                <Alert variant="destructive">
                  <AlertDescription>{state.error}</AlertDescription>
                </Alert>
              )}
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  size="lg"
                  disabled={pending}
                >
                  {pending ? "Abriendo…" : "Confirmar apertura"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
