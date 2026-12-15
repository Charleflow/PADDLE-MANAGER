"use client";

import { useActionState, useState } from "react";
import { Ban, Loader2, Wallet } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/features/auth/schemas";
import { PAYMENT_METHOD, PAYMENT_TYPE } from "@/features/customers/labels";
import { formatShortDate, formatTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { cn } from "@/lib/utils";
import { recordPayment, setDepositRetained, voidPayment } from "./actions";
import { PAYMENT_METHODS, suggestPayment } from "./schemas";

export type PanelPayment = {
  id: string;
  amount_cents: number;
  type: "deposit" | "balance" | "refund";
  method: keyof typeof PAYMENT_METHOD;
  paid_at: string;
  notes: string | null;
  voided_at: string | null;
  void_reason: string | null;
  recorder: string | null;
};

type Props = {
  bookingId: string;
  status: string;
  priceCents: number | null;
  paidCents: number;
  retained: boolean;
  payments: PanelPayment[];
  canVoid: boolean;
  canManage: boolean;
};

function centsToInput(cents: number | null) {
  if (cents === null) return "";
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(cents / 100);
}

export function PaymentsPanel(props: Props) {
  const { bookingId, status, paidCents, retained, payments, canVoid, canManage } = props;
  const suggestion = suggestPayment({ status, priceCents: props.priceCents, paidCents, retained });
  const cancelled = status === "cancelled";

  return (
    <div className="grid gap-4">
      {payments.length === 0 ? (
        <p className="text-muted-foreground text-sm">Todavía no hay pagos.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {payments.map((p) => (
            <PaymentRow key={p.id} payment={p} bookingId={bookingId} canVoid={canVoid} />
          ))}
        </ul>
      )}

      {cancelled && paidCents > 0 && canManage && (
        <RetainToggle bookingId={bookingId} retained={retained} paidCents={paidCents} />
      )}
      {cancelled && retained && <p className="text-sm">La seña quedó para el complejo: no hay nada que devolver.</p>}

      {suggestion && (
        <PaymentForm
          key={`${suggestion.type}-${suggestion.amountCents}`}
          bookingId={bookingId}
          suggestion={suggestion}
          refundOnly={cancelled}
        />
      )}
      {!suggestion && !cancelled && <p className="text-sm font-medium text-emerald-700">Reserva pagada.</p>}
    </div>
  );
}

function PaymentRow({ payment: p, bookingId, canVoid }: { payment: PanelPayment; bookingId: string; canVoid: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(voidPayment, {});
  const voided = Boolean(p.voided_at);
  return (
    <li className="grid gap-2 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={cn(voided && "text-muted-foreground line-through")}>
          <span className="font-medium">{PAYMENT_TYPE[p.type]}</span> · {PAYMENT_METHOD[p.method]}
          <span className="text-muted-foreground block text-xs no-underline">
            {formatShortDate(new Date(p.paid_at))} {formatTime(new Date(p.paid_at))}
            {p.recorder && ` · cobró ${p.recorder}`}
            {p.notes && ` · ${p.notes}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("tabular-nums font-medium", p.type === "refund" && "text-destructive", voided && "line-through opacity-60")}>
            {p.type === "refund" ? "−" : ""}
            {formatARS(p.amount_cents)}
          </span>
          {canVoid && !voided && !confirming && (
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label="Anular pago">
              <Ban />
            </Button>
          )}
        </div>
      </div>
      {voided && (
        <p className="text-muted-foreground text-xs">Anulado{p.void_reason ? `: ${p.void_reason}` : ""}</p>
      )}
      {confirming && !voided && (
        <form action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="paymentId" value={p.id} />
          <input type="hidden" name="bookingId" value={bookingId} />
          <div className="grid flex-1 gap-1">
            <Label htmlFor={`void-${p.id}`} className="text-xs">
              Motivo de la anulación
            </Label>
            <Input id={`void-${p.id}`} name="reason" placeholder="Cargado dos veces" maxLength={200} />
          </div>
          <Button type="submit" size="sm" variant="destructive" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Anular
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            Volver
          </Button>
          {state.message && !state.ok && <FormMessage state={state} />}
        </form>
      )}
    </li>
  );
}

function PaymentForm({
  bookingId,
  suggestion,
  refundOnly,
}: {
  bookingId: string;
  suggestion: { type: "deposit" | "balance" | "refund"; amountCents: number | null };
  refundOnly: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(recordPayment, {});
  const [type, setType] = useState<string>(suggestion.type);
  const [amount, setAmount] = useState(centsToInput(suggestion.amountCents));
  const [method, setMethod] = useState<string>("cash");
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} className="bg-muted/40 grid gap-4 rounded-lg border p-4">
      <input type="hidden" name="bookingId" value={bookingId} />
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Wallet className="size-4" /> {refundOnly ? "Registrar devolución" : "Registrar pago"}
      </p>
      <div className="grid gap-4 sm:grid-cols-3 sm:items-start">
        <div className="grid gap-2">
          <Label htmlFor="type">Tipo</Label>
          {refundOnly ? (
            <>
              <input type="hidden" name="type" value="refund" />
              <Input id="type" value="Devolución" disabled />
            </>
          ) : (
            <NativeSelect id="type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="deposit">Seña</option>
              <option value="balance">Saldo</option>
              <option value="refund">Devolución</option>
            </NativeSelect>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="amount">Monto ($)</Label>
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="10.000"
            aria-invalid={errors.amount ? true : undefined}
          />
          {errors.amount && <p className="text-destructive text-sm">{errors.amount[0]}</p>}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="method">Medio</Label>
          <NativeSelect id="method" name="method" value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD[m]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="payment-notes">Nota (opcional)</Label>
        <Input
          id="payment-notes"
          name="notes"
          maxLength={200}
          placeholder="N.º de operación, quién pagó…"
        />
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {refundOnly || type === "refund" ? "Registrar devolución" : "Registrar pago"}
        </Button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

function RetainToggle({ bookingId, retained, paidCents }: { bookingId: string; retained: boolean; paidCents: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setDepositRetained, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-3 text-sm">
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="retained" value={retained ? "false" : "true"} />
      <span className="flex-1">
        {retained
          ? "La seña quedó para el complejo."
          : `Hay ${formatARS(paidCents)} cobrados. Devolvelos o, si la política es quedarse con la seña, marcala como retenida.`}
      </span>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {retained ? "Deshacer: hay que devolverla" : "Retener seña"}
      </Button>
      {state.message && !state.ok && <FormMessage state={state} />}
    </form>
  );
}
