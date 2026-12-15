/**
 * Arma la grilla de la agenda: para cada día, cancha y turno estándar,
 * qué hay (reserva, bloqueo, libre) y cuántas solicitudes pendientes lo piden.
 * Funciones puras, sin acceso a la base, para poder testearlas.
 */
export type AgendaCourt = { id: string; name: string };

export type AgendaBooking = {
  id: string;
  courtId: string;
  kind: "reservation" | "block";
  status: "confirmed" | "completed" | "no_show" | "cancelled";
  startsAt: string;
  endsAt: string;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  priceCents: number | null;
  paidCents: number | null;
  notes: string | null;
  blockReason: string | null;
};

export type AgendaRequest = {
  id: string;
  courtId: string | null;
  startsAt: string;
  endsAt: string;
  customerName: string;
};

export type AgendaSlot = { start: string; end: string };

export type CellState = "free" | "reserved" | "blocked" | "past";

export type AgendaCell = {
  courtId: string;
  slot: AgendaSlot;
  state: CellState;
  /** Reservas o bloqueos que tocan este turno (normalmente 0 o 1). */
  bookings: AgendaBooking[];
  /** Solicitudes pendientes para este turno y cancha (o sin cancha elegida). */
  requests: AgendaRequest[];
  /** Precio según la grilla, si el turno está libre. */
  priceCents: number | null;
  /** La reserva empezó en un turno anterior y sigue en este. */
  continues: boolean;
};

const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  Date.parse(aStart) < Date.parse(bEnd) && Date.parse(bStart) < Date.parse(aEnd);

export function buildCells(params: {
  slots: AgendaSlot[];
  courts: AgendaCourt[];
  bookings: AgendaBooking[];
  requests: AgendaRequest[];
  priceOf: (courtId: string, slot: AgendaSlot) => number | null;
  now: Date;
}): AgendaCell[][] {
  const { slots, courts, bookings, requests, priceOf, now } = params;
  const active = bookings.filter((b) => b.status !== "cancelled");

  return slots.map((slot) =>
    courts.map((court) => {
      const here = active.filter((b) => b.courtId === court.id && overlaps(b.startsAt, b.endsAt, slot.start, slot.end));
      const asked = requests.filter(
        (r) => (r.courtId === null || r.courtId === court.id) && overlaps(r.startsAt, r.endsAt, slot.start, slot.end),
      );
      const state: CellState = here.some((b) => b.kind === "reservation")
        ? "reserved"
        : here.length > 0
          ? "blocked"
          : Date.parse(slot.end) <= now.getTime()
            ? "past"
            : "free";
      return {
        courtId: court.id,
        slot,
        state,
        bookings: here,
        requests: asked,
        priceCents: state === "free" ? priceOf(court.id, slot) : null,
        continues: here.length > 0 && here.every((b) => Date.parse(b.startsAt) < Date.parse(slot.start)),
      };
    }),
  );
}

/** Ocupación de un día: turnos reservados sobre turnos disponibles (sin contar bloqueados). */
export function occupancy(cells: AgendaCell[][]) {
  const flat = cells.flat();
  const reserved = flat.filter((c) => c.state === "reserved").length;
  const blocked = flat.filter((c) => c.state === "blocked").length;
  const available = flat.length - blocked;
  return {
    reserved,
    blocked,
    total: flat.length,
    free: flat.filter((c) => c.state === "free").length,
    ratio: available > 0 ? reserved / available : 0,
  };
}
