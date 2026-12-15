/**
 * Plantillas para mensajes que inicia el complejo. WhatsApp solo deja mandar
 * texto libre dentro de las 24 horas desde el último mensaje del cliente;
 * fuera de esa ventana hay que usar una plantilla aprobada por Meta.
 *
 * Estas son las que hay que crear en WhatsApp Manager (categoría Utilidad,
 * idioma español de Argentina) con el mismo nombre y los mismos parámetros.
 */
export const TEMPLATES = {
  reserva_confirmada: {
    description: "Al aprobar una solicitud",
    body: "¡Hola {{1}}! Tu reserva quedó confirmada para el {{2}} en {{3}}. ¡Te esperamos!",
    params: ["nombre", "día y horario (ej.: martes 15/12 de 18:00 a 20:00)", "cancha"],
  },
  solicitud_rechazada: {
    description: "Al rechazar una solicitud",
    body: "¡Hola {{1}}! Lamentablemente no podemos confirmarte el turno del {{2}}. Si querés, te pasamos otros horarios disponibles.",
    params: ["nombre", "día y horario"],
  },
  recordatorio_turno: {
    description: "Recordatorio el día del turno (para usar más adelante)",
    body: "¡Hola {{1}}! Te recordamos tu turno de hoy de {{2}} en {{3}}.",
    params: ["nombre", "horario", "cancha"],
  },
} as const;

export type TemplateName = keyof typeof TEMPLATES;

/** Texto final de una plantilla con sus parámetros (para guardar en el historial). */
export function renderTemplate(name: TemplateName, params: string[]): string {
  return TEMPLATES[name].body.replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n) - 1] ?? "");
}

/** Dentro de la ventana de 24 horas se puede mandar texto libre. */
export function insideServiceWindow(lastInboundAt: string | null, now: Date = new Date()): boolean {
  if (!lastInboundAt) return false;
  return now.getTime() - new Date(lastInboundAt).getTime() < 24 * 60 * 60 * 1000;
}
