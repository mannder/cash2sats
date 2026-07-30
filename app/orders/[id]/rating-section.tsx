"use client";

import { useActionState } from "react";
import { submitRatingAction, type RatingState } from "@/lib/actions/ratings";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Rating = {
  id: string;
  fromUserName: string;
  score: number;
  comment: string | null;
  createdAt: Date;
};

type Props = {
  orderId: string;
  canRate: boolean;
  alreadyRated: boolean;
  ratings: Rating[];
};

export default function RatingSection({
  orderId,
  canRate,
  alreadyRated,
  ratings,
}: Props) {
  const [state, action, pending] = useActionState<RatingState, FormData>(
    submitRatingAction,
    undefined
  );

  return (
    <section className="space-y-4">
      <h2 className="text-sm uppercase tracking-wider font-medium text-muted-foreground">
        Ratings
      </h2>

      {ratings.length === 0 && !canRate && (
        <p className="text-sm text-muted-foreground">Aún no hay ratings.</p>
      )}

      {ratings.length > 0 && (
        <ul className="space-y-2">
          {ratings.map((r) => (
            <li key={r.id}>
              <Card className="card-elevated ring-0">
                <CardContent className="py-4">
                  <div className="flex justify-between items-baseline mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{r.fromUserName}</span>
                      <span className="text-warning tabular-nums">
                        {"★".repeat(r.score)}
                        <span className="text-muted-foreground">
                          {"★".repeat(5 - r.score)}
                        </span>
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {r.createdAt.toLocaleString("es-AR")}
                    </span>
                  </div>
                  {r.comment && (
                    <p className="text-sm text-muted-foreground">{r.comment}</p>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {canRate && !alreadyRated && (
        <Card className="card-elevated ring-0">
          <CardHeader>
            <CardTitle className="text-base">
              Dejar rating a la contraparte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form action={action} className="space-y-4">
              <input type="hidden" name="orderId" value={orderId} />
              <div className="space-y-1.5">
                <Label htmlFor={`score-${orderId}`}>Puntaje</Label>
                <select
                  id={`score-${orderId}`}
                  name="score"
                  required
                  defaultValue="5"
                  className="h-8 w-full px-3 rounded-lg border border-border bg-background text-sm"
                >
                  <option value="5">★★★★★ (5)</option>
                  <option value="4">★★★★☆ (4)</option>
                  <option value="3">★★★☆☆ (3)</option>
                  <option value="2">★★☆☆☆ (2)</option>
                  <option value="1">★☆☆☆☆ (1)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`comment-${orderId}`}>
                  Comentario (opcional)
                </Label>
                <Textarea
                  id={`comment-${orderId}`}
                  name="comment"
                  rows={2}
                  maxLength={500}
                />
              </div>
              {state?.error && (
                <Alert variant="destructive">
                  <AlertDescription>{state.error}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" disabled={pending} size="lg">
                {pending ? "Enviando…" : "Publicar rating"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
