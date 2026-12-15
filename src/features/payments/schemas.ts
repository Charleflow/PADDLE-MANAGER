import { z } from "zod";
import { parseARS } from "@/lib/money";

export const PAYMENT_TYPES = ["deposit", "balance", "refund"] as const;
export const PAYMENT_METHODS = ["cash", "transfer", "mercado_pago", "card", "other"] as const;

const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max).nullable());

export const paymentSchema = z.object({
  bookingId: z.uuid(),
  type: z.enum(PAYMENT_TYPES, "Elegí el tipo"),
  method: z.enum(PAYMENT_METHODS, "Elegí el medio de pago"),
  amount: z.string().transform((v, ctx) => {
    const cents = parseARS(v);
    if (cents === null || cents <= 0) {
      ctx.addIssue({ code: "custom", message: "Monto inválido. Ejemplo: 10.000" });
      return z.NEVER;
    }
    return cents;
  }),
  notes: optionalText(200),
});

export const voidSchema = z.object({ paymentId: z.uuid(), bookingId: z.uuid(), reason: optionalText(200) });

export const retainSchema = z.object({
  bookingId: z.uuid(),
  retained: z.enum(["true", "false"]).transform((v) => v === "true"),
});

/** Qué tipo de pago proponer según lo cobrado. */
export function suggestPayment(input: { status: string; priceCents: number | null; paidCents: number; retained: boolean }) {
  if (input.status === "cancelled") {
    return !input.retained && input.paidCents > 0 ? { type: "refund" as const, amountCents: input.paidCents } : null;
  }
  const due = input.priceCents === null ? null : input.priceCents - input.paidCents;
  if (due !== null && due <= 0) return null;
  return { type: input.paidCents === 0 ? ("deposit" as const) : ("balance" as const), amountCents: due };
}
