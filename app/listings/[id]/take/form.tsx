"use client";

import { useActionState } from "react";
import { takeListingAction, type TakeListingState } from "@/lib/actions/orders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function TakeForm({
  listingId,
  kind,
}: {
  listingId: string;
  kind: "PHYSICAL" | "DIGITAL";
}) {
  const [state, formAction, pending] = useActionState<TakeListingState, FormData>(
    takeListingAction,
    undefined
  );

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="listingId" value={listingId} />

      {kind === "PHYSICAL" && (
        <>
          <p className="text-sm text-muted-foreground">
            El spender necesita darte una dirección para que la tienda envíe el
            producto. Ingresala manualmente por ahora — en producción vendría
            del perfil del spender.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="shippingRecipientName">
              Nombre del destinatario
            </Label>
            <Input
              id="shippingRecipientName"
              name="shippingRecipientName"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shippingAddress">Dirección de envío</Label>
            <Textarea
              id="shippingAddress"
              name="shippingAddress"
              required
              rows={3}
              placeholder="Calle, número, ciudad, código postal, país"
            />
          </div>
        </>
      )}

      {state?.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Button
        type="submit"
        disabled={pending}
        size="lg"
        className="w-full"
      >
        {pending ? "Tomando pedido…" : "Confirmar y bloquear escrow"}
      </Button>
    </form>
  );
}
