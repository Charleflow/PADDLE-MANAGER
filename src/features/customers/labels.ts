import type { Database } from "@/types/database.types";

type Enums = Database["public"]["Enums"];

export const BOOKING_STATUS: Record<Enums["booking_status"], { label: string; variant: "default" | "secondary" | "warning" | "destructive" | "outline" }> = {
  confirmed: { label: "Confirmada", variant: "default" },
  completed: { label: "Jugada", variant: "secondary" },
  cancelled: { label: "Cancelada", variant: "outline" },
  no_show: { label: "No vino", variant: "destructive" },
};

export const REQUEST_STATUS: Record<Enums["request_status"], { label: string; variant: "default" | "secondary" | "warning" | "destructive" | "outline" }> = {
  pending: { label: "Pendiente", variant: "warning" },
  approved: { label: "Aprobada", variant: "default" },
  rejected: { label: "Rechazada", variant: "outline" },
  expired: { label: "Vencida", variant: "outline" },
  withdrawn: { label: "Retirada", variant: "outline" },
};

export const REQUEST_SOURCE: Record<Enums["request_source"], string> = {
  whatsapp: "WhatsApp",
  phone: "Teléfono",
  in_person: "En persona",
  manual: "Carga manual",
};

export const PAYMENT_METHOD: Record<Enums["payment_method"], string> = {
  cash: "Efectivo",
  transfer: "Transferencia",
  mercado_pago: "Mercado Pago",
  card: "Tarjeta",
  other: "Otro",
};

export const PAYMENT_TYPE: Record<Enums["payment_type"], string> = {
  deposit: "Seña",
  balance: "Saldo",
  refund: "Devolución",
};

/** Enlace para abrir un chat de WhatsApp con el cliente. */
export function whatsappHref(e164: string): string {
  return `https://wa.me/${e164.replace(/\D/g, "")}`;
}
