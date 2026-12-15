"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, Clock, Loader2, MessageCircle, TriangleAlert, X } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/features/auth/schemas";
import { REQUEST_SOURCE, whatsappHref } from "@/features/customers/labels";
import { formatDayShort, formatShortDate, formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { approveRequest, rejectRequest } from "./actions";
import type { PendingRequest } from "./queries";

/** Centavos a lo que escribiría una persona: 3000000 → "30.000". */
function centsToInput(cents: number | null) {
  if (cents === null) return "";
  const pesos = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(cents / 100);
  return pesos;
}

export function RequestCard({ request: r, canDecide }: { request: PendingRequest; canDecide: boolean }) {
  const [mode, setMode] = useState<"idle" | "approve" | "reject">("idle");
  const start = new Date(r.startsAt);
  const free = r.courts.filter((c) => !c.takenBy);
  const preferred = r.courts.find((c) => c.id === r.preferredCourtId);
  const preferredTaken = preferred?.takenBy != null;

  return (
    <Card className="gap-4 p-4 sm:p-5" id={`solicitud-${r.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold">
            <span className="sr-only">{formatDayShort(start)}, </span>
            {formatTime(start)} a {formatTime(new Date(r.endsAt))}
          </p>
          <p className="text-muted-foreground text-sm">
            {preferred ? preferred.name : "Cualquier cancha"} · por {REQUEST_SOURCE[r.source]} · cargada el{" "}
            {formatShortDate(new Date(r.createdAt))} {formatTime(new Date(r.createdAt))}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {free.length === 0 ? (
            <Badge variant="destructive">Sin canchas libres</Badge>
          ) : preferredTaken ? (
            <Badge variant="warning">La cancha pedida está ocupada</Badge>
          ) : (
            <Badge variant="secondary">
              {free.length === r.courts.length ? "Libre" : `Libre en ${free.map((c) => c.name).join(", ")}`}
            </Badge>
          )}
          {r.competing > 0 && (
            <Badge variant="warning">
              {r.competing === 1 ? "Otra solicitud" : `${r.competing} solicitudes más`} para este horario
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <div className="min-w-0">
          <Link href={`/clientes/${r.customer.id}`} className="font-medium hover:underline">
            {r.customer.name}
          </Link>
          <p className="text-muted-foreground text-sm">
            {r.customer.phone ? formatPhone(r.customer.phone) : "Sin teléfono"}
          </p>
        </div>
        {r.customer.phone && (
          <Button asChild variant="outline" size="sm">
            <a href={whatsappHref(r.customer.phone)} target="_blank" rel="noreferrer">
              <MessageCircle /> WhatsApp
            </a>
          </Button>
        )}
      </div>

      {r.notes && <p className="text-sm">“{r.notes}”</p>}
      {r.expiresAt && (
        <p className="text-muted-foreground flex items-center gap-1 text-xs">
          <Clock className="size-3.5" /> Vence el {formatShortDate(new Date(r.expiresAt))} a las{" "}
          {formatTime(new Date(r.expiresAt))}
        </p>
      )}

      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {r.courts.map((c) => (
          <li key={c.id} className="flex justify-between gap-2 rounded-md bg-muted/50 px-3 py-2">
            <span className="font-medium">{c.name}</span>
            <span className={c.takenBy ? "text-muted-foreground truncate" : "tabular-nums"}>
              {c.takenBy ?? (c.priceCents !== null ? formatARS(c.priceCents) : "Libre, sin precio")}
            </span>
          </li>
        ))}
      </ul>

      {!canDecide ? (
        <p className="text-muted-foreground text-sm">La aprueba o rechaza un administrador o el dueño.</p>
      ) : mode === "idle" ? (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setMode("approve")} disabled={free.length === 0}>
            <Check /> Aprobar
          </Button>
          <Button variant="outline" onClick={() => setMode("reject")}>
            <X /> Rechazar
          </Button>
        </div>
      ) : mode === "approve" ? (
        <ApproveForm request={r} onCancel={() => setMode("idle")} />
      ) : (
        <RejectForm requestId={r.id} onCancel={() => setMode("idle")} />
      )}
    </Card>
  );
}

function ApproveForm({ request: r, onCancel }: { request: PendingRequest; onCancel: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(approveRequest, {});
  const free = r.courts.filter((c) => !c.takenBy);
  const initial = free.find((c) => c.id === r.preferredCourtId) ?? free[0];
  const [courtId, setCourtId] = useState(initial?.id ?? "");
  const [price, setPrice] = useState(centsToInput(initial?.priceCents ?? null));
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="grid gap-4 rounded-lg border border-primary/30 bg-primary/5 p-4">
      <input type="hidden" name="requestId" value={r.id} />
      {r.preferredCourtId && courtId && courtId !== r.preferredCourtId && (
        <p className="flex items-center gap-2 text-sm">
          <TriangleAlert className="size-4 text-amber-600" /> El cliente pidió otra cancha: confirmá el cambio con él.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3 sm:items-start">
        <div className="grid gap-2">
          <Label htmlFor={`court-${r.id}`}>Cancha</Label>
          <NativeSelect
            id={`court-${r.id}`}
            name="courtId"
            value={courtId}
            onChange={(e) => {
              setCourtId(e.target.value);
              setPrice(centsToInput(r.courts.find((c) => c.id === e.target.value)?.priceCents ?? null));
            }}
          >
            {r.courts.map((c) => (
              <option key={c.id} value={c.id} disabled={c.takenBy !== null}>
                {c.name}
                {c.takenBy ? " (ocupada)" : ""}
              </option>
            ))}
          </NativeSelect>
          {errors.courtId && <p className="text-destructive text-sm">{errors.courtId[0]}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`price-${r.id}`}>Precio ($)</Label>
          <Input
            id={`price-${r.id}`}
            name="price"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="30.000"
            aria-invalid={errors.price ? true : undefined}
          />
          {errors.price && <p className="text-destructive text-sm">{errors.price[0]}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`notes-${r.id}`}>Nota (opcional)</Label>
          <Input id={`notes-${r.id}`} name="notes" defaultValue={r.notes ?? ""} maxLength={500} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !courtId}>
          {pending && <Loader2 className="animate-spin" />}
          Confirmar reserva
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Volver
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

function RejectForm({ requestId, onCancel }: { requestId: string; onCancel: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(rejectRequest, {});
  return (
    <form action={action} className="grid gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
      <input type="hidden" name="requestId" value={requestId} />
      <div className="grid gap-2">
        <Label htmlFor={`reason-${requestId}`}>Motivo (opcional, se incluye en el aviso)</Label>
        <Input id={`reason-${requestId}`} name="reason" maxLength={200} placeholder="Ese horario ya está reservado" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Rechazar solicitud
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Volver
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
