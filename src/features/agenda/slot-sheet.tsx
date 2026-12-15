"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { CalendarPlus, Inbox, Loader2, Lock, MessageCircle, Phone } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { FormState } from "@/features/auth/schemas";
import { formatLongDate, formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { blockSlot, unblockSlot } from "./actions";
import type { AgendaCell } from "./grid";

export function SlotSheet({
  cell,
  courtName,
  canManage,
  date,
  onClose,
}: {
  cell: AgendaCell | null;
  courtName: string;
  canManage: boolean;
  /** Día de la agenda (AAAA-MM-DD), para cargar una reserva en este turno. */
  date: string;
  onClose: () => void;
}) {
  return (
    <Sheet open={cell !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto p-6 sm:max-w-md">
        {cell && <SlotDetail cell={cell} courtName={courtName} canManage={canManage} date={date} onDone={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function SlotDetail({
  cell,
  courtName,
  canManage,
  date,
  onDone,
}: {
  cell: AgendaCell;
  courtName: string;
  canManage: boolean;
  date: string;
  onDone: () => void;
}) {
  const start = new Date(cell.slot.start);
  const end = new Date(cell.slot.end);

  return (
    <div className="grid gap-5">
      <div className="grid gap-1 pr-8">
        <SheetTitle className="text-lg">
          {courtName} · {formatTime(start)} a {formatTime(end)}
        </SheetTitle>
        <SheetDescription className="first-letter:uppercase">{formatLongDate(start)}</SheetDescription>
      </div>

      {cell.bookings.map((b) =>
        b.kind === "reservation" ? (
          <div key={b.id} className="grid gap-3 rounded-lg border p-4">
            <div className="flex items-center justify-between gap-2">
              {b.customerId ? (
                <Link href={`/clientes/${b.customerId}`} className="font-semibold hover:underline">
                  {b.customerName}
                </Link>
              ) : (
                <p className="font-semibold">{b.customerName}</p>
              )}
              <Badge>Confirmada</Badge>
            </div>
            <p className="text-muted-foreground text-sm tabular-nums">
              {formatTime(new Date(b.startsAt))} a {formatTime(new Date(b.endsAt))}
            </p>
            {b.customerPhone && (
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <a href={`https://wa.me/${b.customerPhone.replace("+", "")}`} target="_blank" rel="noreferrer">
                    <MessageCircle /> WhatsApp
                  </a>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <a href={`tel:${b.customerPhone}`}>
                    <Phone /> {formatPhone(b.customerPhone)}
                  </a>
                </Button>
              </div>
            )}
            {b.priceCents !== null && (
              <dl className="grid grid-cols-3 gap-2 text-sm tabular-nums">
                <div>
                  <dt className="text-muted-foreground text-xs">Precio</dt>
                  <dd>{formatARS(b.priceCents)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Pagado</dt>
                  <dd>{formatARS(b.paidCents ?? 0)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Saldo</dt>
                  <dd className="font-medium">{formatARS(b.priceCents - (b.paidCents ?? 0))}</dd>
                </div>
              </dl>
            )}
            {b.notes && <p className="bg-muted rounded-md px-3 py-2 text-sm">{b.notes}</p>}
            <Button asChild size="sm" variant="outline" className="w-fit">
              <Link href={`/reservas/${b.id}`}>Ver reserva{canManage ? ", modificar o cancelar" : ""}</Link>
            </Button>
          </div>
        ) : (
          <div key={b.id} className="grid gap-3 rounded-lg border border-dashed p-4">
            <p className="flex items-center gap-2 font-semibold">
              <Lock className="size-4" /> Horario bloqueado
            </p>
            {b.blockReason && <p className="text-sm">{b.blockReason}</p>}
            <p className="text-muted-foreground text-sm tabular-nums">
              {formatTime(new Date(b.startsAt))} a {formatTime(new Date(b.endsAt))}
            </p>
            {canManage && <UnblockForm bookingId={b.id} onDone={onDone} />}
          </div>
        ),
      )}

      {cell.state === "free" && (
        <div className="grid gap-1">
          <p className="text-sm font-medium">Turno libre</p>
          <p className="text-muted-foreground text-sm">
            {cell.priceCents !== null ? `Precio: ${formatARS(cell.priceCents)}` : "Sin precio cargado para este turno"}
          </p>
        </div>
      )}
      {cell.state === "past" && <p className="text-muted-foreground text-sm">Este turno ya terminó.</p>}

      {cell.requests.length > 0 && (
        <div className="grid gap-2 rounded-lg border border-amber-300/60 bg-amber-50/50 p-4 dark:bg-amber-950/20">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Inbox className="size-4" /> Solicitudes pendientes para este turno
          </p>
          <ul className="text-sm">
            {cell.requests.map((r) => (
              <li key={r.id}>{r.customerName}</li>
            ))}
          </ul>
          <Link href="/solicitudes" className="text-primary text-sm font-medium">
            Ver solicitudes
          </Link>
        </div>
      )}

      {cell.state === "free" && canManage && (
        <Button asChild>
          <Link
            href={`/reservas/nueva?${new URLSearchParams({ fecha: date, inicio: cell.slot.start, cancha: cell.courtId })}`}
          >
            <CalendarPlus /> Cargar reserva
          </Link>
        </Button>
      )}
      {cell.state === "free" && canManage && <BlockForm cell={cell} onDone={onDone} />}
    </div>
  );
}

function useCloseOnSuccess(state: FormState, onDone: () => void) {
  useEffect(() => {
    if (state.ok) {
      const t = setTimeout(onDone, 700);
      return () => clearTimeout(t);
    }
  }, [state.ok, onDone]);
}

function BlockForm({ cell, onDone }: { cell: AgendaCell; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(blockSlot, {});
  useCloseOnSuccess(state, onDone);
  return (
    <form action={action} className="grid gap-3 border-t pt-4">
      <input type="hidden" name="courtId" value={cell.courtId} />
      <input type="hidden" name="startsAt" value={cell.slot.start} />
      <input type="hidden" name="endsAt" value={cell.slot.end} />
      <div className="grid gap-2">
        <Label htmlFor="reason">Bloquear este horario</Label>
        <Input id="reason" name="reason" placeholder="Motivo: mantenimiento, clase, torneo…" maxLength={120} />
      </div>
      <FormMessage state={state} />
      <Button type="submit" variant="secondary" disabled={pending || state.ok}>
        {pending ? <Loader2 className="animate-spin" /> : <Lock />}
        Bloquear
      </Button>
    </form>
  );
}

function UnblockForm({ bookingId, onDone }: { bookingId: string; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(unblockSlot, {});
  useCloseOnSuccess(state, onDone);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      <FormMessage state={state} />
      <Button type="submit" variant="outline" size="sm" disabled={pending || state.ok} className="w-fit">
        {pending && <Loader2 className="animate-spin" />}
        Quitar bloqueo
      </Button>
    </form>
  );
}
