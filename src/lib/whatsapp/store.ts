import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { InboundMessage, StatusUpdate } from "./parse";

type Admin = SupabaseClient<Database>;

/**
 * Guarda los mensajes que llegan. Si el teléfono es de un cliente, se vincula.
 * Meta puede mandar el mismo aviso más de una vez: el id de WhatsApp es único
 * y los repetidos se ignoran.
 */
export async function storeInbound(admin: Admin, messages: InboundMessage[], raw: unknown) {
  if (messages.length === 0) return;
  const phones = [...new Set(messages.map((m) => m.phoneE164))];
  const { data: customers, error } = await admin.from("customers").select("id, phone_e164").in("phone_e164", phones);
  if (error) throw error;
  const byPhone = new Map((customers ?? []).map((c) => [c.phone_e164, c.id]));

  const { error: insertError } = await admin.from("whatsapp_messages").upsert(
    messages.map((m) => ({
      direction: "inbound" as const,
      wa_message_id: m.waMessageId,
      phone_e164: m.phoneE164,
      customer_id: byPhone.get(m.phoneE164) ?? null,
      body: m.body,
      // El nombre del perfil de WhatsApp sirve para precargar la solicitud.
      raw: { profile_name: m.name, sent_at: m.sentAt, payload: raw } as never,
    })),
    { onConflict: "wa_message_id", ignoreDuplicates: true },
  );
  if (insertError) throw insertError;
}

/** Enviado, entregado, leído o fallido: solo para los mensajes que mandamos. */
export async function storeStatuses(admin: Admin, statuses: StatusUpdate[]) {
  for (const s of statuses) {
    const { error } = await admin
      .from("whatsapp_messages")
      .update({ status: s.status })
      .eq("wa_message_id", s.waMessageId)
      .eq("direction", "outbound");
    if (error) throw error;
  }
}

/** Registra lo que mandamos desde la app. */
export async function storeOutbound(
  admin: Admin,
  input: {
    waMessageId: string;
    phoneE164: string;
    customerId: string | null;
    requestId: string | null;
    body: string;
    templateName: string | null;
  },
) {
  const { error } = await admin.from("whatsapp_messages").insert({
    direction: "outbound",
    wa_message_id: input.waMessageId,
    phone_e164: input.phoneE164,
    customer_id: input.customerId,
    request_id: input.requestId,
    body: input.body,
    template_name: input.templateName,
    status: "sent",
  });
  if (error) throw error;
}
