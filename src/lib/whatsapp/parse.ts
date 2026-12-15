import { z } from "zod";

/**
 * Lectura tolerante del aviso que manda Meta. Solo tomamos lo que usamos:
 * mensajes entrantes (texto o, si no es texto, su tipo) y cambios de estado
 * de los que enviamos. Lo demás se ignora sin romper.
 */
const messageSchema = z.object({
  id: z.string(),
  from: z.string(),
  timestamp: z.string().optional(),
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  button: z.object({ text: z.string() }).optional(),
  interactive: z
    .object({
      button_reply: z.object({ title: z.string() }).optional(),
      list_reply: z.object({ title: z.string() }).optional(),
    })
    .optional(),
});

const statusSchema = z.object({
  id: z.string(),
  status: z.string(),
  recipient_id: z.string().optional(),
});

const valueSchema = z.object({
  contacts: z.array(z.object({ wa_id: z.string(), profile: z.object({ name: z.string() }).optional() })).optional(),
  messages: z.array(z.unknown()).optional(),
  statuses: z.array(z.unknown()).optional(),
});

const payloadSchema = z.object({
  object: z.string(),
  entry: z.array(z.object({ changes: z.array(z.object({ field: z.string(), value: z.unknown() })) })),
});

export type InboundMessage = {
  waMessageId: string;
  phoneE164: string;
  name: string | null;
  body: string;
  sentAt: string | null;
};
export type StatusUpdate = { waMessageId: string; status: string };

export function parseWebhook(payload: unknown): { messages: InboundMessage[]; statuses: StatusUpdate[] } {
  const out = { messages: [] as InboundMessage[], statuses: [] as StatusUpdate[] };
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success || parsed.data.object !== "whatsapp_business_account") return out;

  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      if (change.field !== "messages") continue;
      const value = valueSchema.safeParse(change.value);
      if (!value.success) continue;
      const names = new Map((value.data.contacts ?? []).map((c) => [c.wa_id, c.profile?.name ?? null]));

      for (const raw of value.data.messages ?? []) {
        const m = messageSchema.safeParse(raw);
        if (!m.success) continue;
        const d = m.data;
        const body =
          d.text?.body ??
          d.button?.text ??
          d.interactive?.button_reply?.title ??
          d.interactive?.list_reply?.title ??
          `[${d.type}]`;
        out.messages.push({
          waMessageId: d.id,
          phoneE164: `+${d.from.replace(/\D/g, "")}`,
          name: names.get(d.from) ?? null,
          body,
          sentAt: d.timestamp ? new Date(Number(d.timestamp) * 1000).toISOString() : null,
        });
      }
      for (const raw of value.data.statuses ?? []) {
        const s = statusSchema.safeParse(raw);
        if (s.success) out.statuses.push({ waMessageId: s.data.id, status: s.data.status });
      }
    }
  }
  return out;
}
