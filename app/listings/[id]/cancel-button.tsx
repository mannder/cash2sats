"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelListingAction } from "@/lib/actions/listings";
import { Button } from "@/components/ui/button";

export default function CancelListingButton({ listingId }: { listingId: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={pending}
      onClick={() => {
        if (!confirm("¿Cancelar este listing?")) return;
        startTransition(async () => {
          await cancelListingAction(listingId);
          router.refresh();
        });
      }}
    >
      {pending ? "Cancelando…" : "Cancelar listing"}
    </Button>
  );
}
