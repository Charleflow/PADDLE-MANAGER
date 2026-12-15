import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getWebhookConfig } from "@/lib/whatsapp/config";
import { parseWebhook } from "@/lib/whatsapp/parse";
import { verifySignature } from "@/lib/whatsapp/signature";
import { storeInbound, storeStatuses } from "@/lib/whatsapp/store";

/**
 * Webhook de WhatsApp Cloud API.
 * GET: Meta verifica la URL al conectarla (devuelve hub.challenge si el token coincide).
 * POST: llegan mensajes y estados. Solo se aceptan avisos firmados con el secreto de la app.
 * Esta ruta es pública (no pide sesión): la seguridad es la firma.
 */
export async function GET(request: NextRequest) {
  const config = getWebhookConfig();
  if (!config) return new NextResponse("WhatsApp no está configurado", { status: 503 });

  const params = request.nextUrl.searchParams;
  if (params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === config.verifyToken) {
    return new NextResponse(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("Token de verificación inválido", { status: 403 });
}

export async function POST(request: NextRequest) {
  const config = getWebhookConfig();
  const admin = createAdminClient();
  if (!config || !admin) return new NextResponse("WhatsApp no está configurado", { status: 503 });

  const rawBody = await request.text();
  if (!verifySignature(rawBody, request.headers.get("x-hub-signature-256"), config.appSecret)) {
    return new NextResponse("Firma inválida", { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new NextResponse("JSON inválido", { status: 400 });
  }

  const { messages, statuses } = parseWebhook(payload);
  try {
    await storeInbound(admin, messages, payload);
    await storeStatuses(admin, statuses);
  } catch (e) {
    // 500 hace que Meta reintente más tarde.
    console.error("[whatsapp] no se pudo guardar el aviso", e);
    return new NextResponse("Error al guardar", { status: 500 });
  }
  return NextResponse.json({ ok: true, messages: messages.length, statuses: statuses.length });
}
