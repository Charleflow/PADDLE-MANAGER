import "server-only";
import { createClient } from "@/lib/supabase/server";

export type InboxMessage = {
  id: string;
  phone: string;
  body: string;
  receivedAt: string;
  profileName: string | null;
  customer: { id: string; full_name: string } | null;
};

function profileName(raw: unknown): string | null {
  if (raw && typeof raw === "object" && "profile_name" in raw) {
    const v = (raw as { profile_name: unknown }).profile_name;
    return typeof v === "string" && v.trim() ? v.trim() : null;
  }
  return null;
}

/** Mensajes recibidos que nadie atendió todavía, del más nuevo al más viejo. */
export async function getInbox(limit = 50): Promise<InboxMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("id, phone_e164, body, created_at, raw, customers(id, full_name)")
    .eq("direction", "inbound")
    .eq("status", "received")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map((m) => ({
    id: m.id,
    phone: m.phone_e164,
    body: m.body ?? "",
    receivedAt: m.created_at,
    profileName: profileName(m.raw),
    customer: m.customers,
  }));
}

export async function countInbox(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("whatsapp_messages")
    .select("id", { count: "exact", head: true })
    .eq("direction", "inbound")
    .eq("status", "received");
  if (error) throw error;
  return count ?? 0;
}

/** Un mensaje para precargar la solicitud. */
export async function getInboxMessage(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("id, phone_e164, body, raw, customer_id")
    .eq("id", id)
    .eq("direction", "inbound")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    phone: data.phone_e164,
    body: data.body ?? "",
    name: profileName(data.raw),
    customerId: data.customer_id,
  };
}

/** Último mensaje del cliente: define si se puede mandar texto libre (24 h). */
export async function lastInboundAt(phoneE164: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("created_at")
    .eq("direction", "inbound")
    .eq("phone_e164", phoneE164)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.created_at ?? null;
}

/** Mensajes enviados por la app para una solicitud (para no mandar dos veces). */
export async function sentForRequest(requestId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("id, status, created_at")
    .eq("direction", "outbound")
    .eq("request_id", requestId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}
