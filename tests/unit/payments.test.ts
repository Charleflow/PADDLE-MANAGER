import { describe, expect, it } from "vitest";
import { paymentSchema, suggestPayment } from "@/features/payments/schemas";

const ID = "10000000-0000-4000-a000-000000000001";

describe("pagos", () => {
  it("convierte el monto a centavos", () => {
    expect(paymentSchema.parse({ bookingId: ID, type: "deposit", method: "transfer", amount: "10.000", notes: "" })).toEqual({
      bookingId: ID,
      type: "deposit",
      method: "transfer",
      amount: 1_000_000,
      notes: null,
    });
  });

  it("rechaza montos en cero o inválidos y medios desconocidos", () => {
    expect(paymentSchema.safeParse({ bookingId: ID, type: "deposit", method: "cash", amount: "0" }).success).toBe(false);
    expect(paymentSchema.safeParse({ bookingId: ID, type: "deposit", method: "cash", amount: "diez" }).success).toBe(false);
    expect(paymentSchema.safeParse({ bookingId: ID, type: "deposit", method: "bitcoin", amount: "10" }).success).toBe(false);
  });

  it("propone seña si no pagó nada y saldo si ya pagó algo", () => {
    expect(suggestPayment({ status: "confirmed", priceCents: 3_000_000, paidCents: 0, retained: false })).toEqual({
      type: "deposit",
      amountCents: 3_000_000,
    });
    expect(suggestPayment({ status: "confirmed", priceCents: 3_000_000, paidCents: 1_000_000, retained: false })).toEqual({
      type: "balance",
      amountCents: 2_000_000,
    });
    expect(suggestPayment({ status: "completed", priceCents: 3_000_000, paidCents: 3_000_000, retained: false })).toBeNull();
  });

  it("en una cancelada propone devolver lo cobrado, salvo que se retenga la seña", () => {
    expect(suggestPayment({ status: "cancelled", priceCents: 3_000_000, paidCents: 1_000_000, retained: false })).toEqual({
      type: "refund",
      amountCents: 1_000_000,
    });
    expect(suggestPayment({ status: "cancelled", priceCents: 3_000_000, paidCents: 1_000_000, retained: true })).toBeNull();
  });
});
