import { describe, expect, it } from "vitest";
import {
  approvedMessage,
  rejectedMessage,
  whatsappMessageHref,
} from "@/features/requests/messages";
import {
  approveSchema,
  newRequestSchema,
  rejectSchema,
} from "@/features/requests/schemas";

// Martes 15/12/2026, 18:00 a 20:00 en Jujuy (UTC-3)
const slot = {
  startsAt: "2026-12-15T21:00:00Z",
  endsAt: "2026-12-15T23:00:00Z",
};
const ID = "10000000-0000-4000-a000-000000000001";

describe("mensajes de WhatsApp", () => {
  it("confirma con día, horario, cancha y precio", () => {
    expect(
      approvedMessage({
        ...slot,
        customerName: "Martina Quispe",
        courtName: "Cancha 1",
        priceCents: 3_000_000,
      }).replace(/\u00a0/g, " "),
    ).toBe(
      "¡Hola Martina! Tu reserva quedó confirmada para el martes 15/12 de 18:00 a 20:00 en Cancha 1. El valor del turno es $ 30.000,00. ¡Te esperamos!",
    );
  });

  it("omite el precio si no hay", () => {
    expect(
      approvedMessage({
        ...slot,
        customerName: "Lucas",
        courtName: "Cancha 2",
        priceCents: null,
      }),
    ).not.toContain("valor");
  });

  it("rechaza con o sin motivo", () => {
    expect(
      rejectedMessage({
        ...slot,
        customerName: "Sofía Cruz",
        reason: "lluvia",
      }),
    ).toContain("turno del martes 15/12 de 18:00 a 20:00 (lluvia)");
    expect(
      rejectedMessage({ ...slot, customerName: "Sofía", reason: null }),
    ).not.toContain("(");
  });

  it("arma el enlace con el texto codificado", () => {
    expect(whatsappMessageHref("+5493884100001", "Hola ¿todo bien?")).toBe(
      "https://wa.me/5493884100001?text=Hola%20%C2%BFtodo%20bien%3F",
    );
  });
});

describe("schemas de solicitudes", () => {
  const base = {
    date: "2026-12-16",
    start: "2026-12-16T23:00:00.000Z",
    source: "whatsapp",
  };

  it("acepta un cliente elegido y cancha vacía = cualquiera", () => {
    expect(
      newRequestSchema.parse({ ...base, customerId: ID, courtId: "" }),
    ).toMatchObject({
      customerId: ID,
      courtId: null,
    });
  });

  it("valida fecha, horario y origen", () => {
    const r = newRequestSchema.safeParse({
      fullName: "Ana",
      date: "16/12",
      start: "18:00",
      source: "fax",
    });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(r.error.issues.map((i) => i.path[0])).toEqual(
        expect.arrayContaining(["date", "start", "source"]),
      );
  });

  it("convierte el precio a centavos y acepta vacío", () => {
    expect(
      approveSchema.parse({ requestId: ID, courtId: ID, price: "30.000" })
        .price,
    ).toBe(3_000_000);
    expect(
      approveSchema.parse({ requestId: ID, courtId: ID, price: "" }).price,
    ).toBeNull();
    expect(
      approveSchema.safeParse({ requestId: ID, courtId: ID, price: "treinta" })
        .success,
    ).toBe(false);
  });

  it("el motivo de rechazo es opcional", () => {
    expect(
      rejectSchema.parse({ requestId: ID, reason: "  " }).reason,
    ).toBeNull();
  });
});
