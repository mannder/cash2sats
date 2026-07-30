"use client";

import { useActionState, useState } from "react";
import { createListingAction, type CreateListingState } from "@/lib/actions/listings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function NewListingForm() {
  const [state, formAction, pending] = useActionState<CreateListingState, FormData>(
    createListingAction,
    undefined
  );
  const [kind, setKind] = useState<"PHYSICAL" | "DIGITAL">("PHYSICAL");

  return (
    <form action={formAction} className="space-y-5">
      <fieldset className="space-y-2">
        <Label>Tipo de producto</Label>
        <div className="grid grid-cols-2 gap-2">
          <KindOption
            value="PHYSICAL"
            selected={kind === "PHYSICAL"}
            onSelect={() => setKind("PHYSICAL")}
            title="Físico"
            hint="Con envío"
          />
          <KindOption
            value="DIGITAL"
            selected={kind === "DIGITAL"}
            onSelect={() => setKind("DIGITAL")}
            title="Digital"
            hint="Código / gift card"
          />
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="title">Título</Label>
        <Input
          id="title"
          name="title"
          required
          maxLength={120}
          placeholder="ej. Auriculares Sony WH-1000XM5"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="description">Descripción</Label>
        <Textarea
          id="description"
          name="description"
          required
          rows={4}
          maxLength={2000}
          placeholder="Detalles del producto, especificaciones, condiciones de entrega…"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="productUrl" className="flex items-center gap-2">
          Link al producto
          <span className="text-xs font-normal text-primary">muy recomendado</span>
        </Label>
        <Input
          id="productUrl"
          name="productUrl"
          type="url"
          placeholder="https://tienda.com/producto-exacto"
        />
        <p className="text-xs text-muted-foreground">
          Link exacto a la tienda donde el comprador debe comprarlo (Amazon,
          MercadoLibre, etc.). Sin link, hay más riesgo de que te llegue algo
          distinto y termine en disputa.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="amountFiat">Monto</Label>
          <Input
            id="amountFiat"
            name="amountFiat"
            type="number"
            step="0.01"
            min="1"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="currency">Moneda</Label>
          <select
            id="currency"
            name="currency"
            defaultValue="USD"
            className="h-8 w-full px-3 rounded-lg border border-border bg-background text-sm"
          >
            <option value="USD">USD</option>
            <option value="ARS">ARS</option>
          </select>
        </div>
      </div>

      {kind === "PHYSICAL" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="shippingCity">Ciudad (envío)</Label>
            <Input id="shippingCity" name="shippingCity" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shippingCountry">País</Label>
            <Input id="shippingCountry" name="shippingCountry" />
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="expiresInDays">Vigencia (días)</Label>
        <Input
          id="expiresInDays"
          name="expiresInDays"
          type="number"
          min="1"
          max="30"
          defaultValue={7}
        />
      </div>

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
        {pending ? "Publicando…" : "Publicar pedido"}
      </Button>
    </form>
  );
}

function KindOption({
  value,
  selected,
  onSelect,
  title,
  hint,
}: {
  value: string;
  selected: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-all ${
        selected
          ? "border-primary bg-primary/5 ring-2 ring-primary/20"
          : "border-border hover:border-border/80"
      }`}
    >
      <input
        type="radio"
        name="kind"
        value={value}
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />
      <div
        className={`h-4 w-4 rounded-full border-2 shrink-0 transition-colors ${
          selected ? "border-primary bg-primary" : "border-border"
        }`}
      >
        {selected && (
          <div className="h-full w-full rounded-full bg-background scale-[0.35]" />
        )}
      </div>
      <div>
        <div className="font-medium text-sm">{title}</div>
        <div className="text-xs text-muted-foreground">{hint}</div>
      </div>
    </label>
  );
}
