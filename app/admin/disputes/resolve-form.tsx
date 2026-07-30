"use client";

import { useActionState } from "react";
import { resolveDisputeAction, type ResolveState } from "@/lib/actions/disputes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ResolveForm({ disputeId }: { disputeId: string }) {
  const [state, action, pending] = useActionState<ResolveState, FormData>(
    resolveDisputeAction,
    undefined
  );

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="disputeId" value={disputeId} />
      <div className="space-y-1.5">
        <Label htmlFor={`res-${disputeId}`}>Resolución</Label>
        <select
          id={`res-${disputeId}`}
          name="resolution"
          required
          defaultValue=""
          className="h-8 w-full px-3 rounded-lg border border-border bg-background text-sm"
        >
          <option value="" disabled>
            Elegir…
          </option>
          <option value="RELEASED_TO_BUYER">
            Liberar al buyer (producto llegó)
          </option>
          <option value="REFUNDED_TO_SPENDER">
            Devolver al spender (producto no llegó)
          </option>
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`notes-${disputeId}`}>Notas (opcional)</Label>
        <Textarea
          id={`notes-${disputeId}`}
          name="notes"
          rows={2}
        />
      </div>
      {state?.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={pending} size="lg">
        {pending ? "Resolviendo…" : "Resolver disputa"}
      </Button>
    </form>
  );
}
