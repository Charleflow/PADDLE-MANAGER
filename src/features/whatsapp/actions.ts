"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/features/auth/schemas";
import { approvedMessage, firstName, rejectedMessage, slotText } from "@/features/requests/messages";
import { getDecidedRequest } from "@/features/requests/queries";
import { requirePermission } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getMessagingProvider } from "@/lib/whatsapp/provider";
import { storeOutbound } from "@/lib/whatsapp/store";
import { insideServiceWindow, renderTemplate, type TemplateName } from "@/lib/whatsapp/templates";
import { lastInboundAt, sentForRequest } from "./queries";

const idSchema = z.object({ id: z.uuid() });

export async function markHandled(formData: FormData): Promise<void> {
  await requirePermission("operateFrontDesk");
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const supabase = await createClient();
  await supabase.from("whatsapp_messages").update({ status: "handled" }).eq("id", parsed.data.id);
  revalidatePath("/solicitudes");
}

/**
 * Avisa al cliente desde la app que su solicitud se aprobó o rechazó.
 * Dentro de las 24 h desde su último mensaje va como texto libre; fuera de
 * esa ventana, con la plantilla aprobada en Meta.
 */
export async function sendDecisionMessage(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("decideRequests");
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { message: "Solicitud inválida" };

  const provider = getMessagingProvider();
  const admin = createAdminClient();
  if (!provider.enabled || !admin) {
    return { message: "WhatsApp no está configurado: usá el botón para abrirlo en el teléfono." };
  }

  const r = await getDecidedRequest(parsed.data.id);
  const phone = r?.customers?.phone_e164;
  if (!r || !r.customers || !phone) return { message: "La solicitud no tiene un teléfono para avisar." };
  if (await sentForRequest(r.id)) return { ok: true, message: "Ya se le avisó por WhatsApp." };

  const approved = r.status === "approved";
  const slot = { startsAt: r.starts_at, endsAt: r.ends_at, customerName: r.customers.full_name };
  const courtName = r.courts?.name ?? "";

  let result;
  let body: string;
  let templateName: TemplateName | null = null;
  if (insideServiceWindow(await lastInboundAt(phone))) {
    body = approved
      ? approvedMessage({ ...slot, courtName, priceCents: r.bookings?.price_cents ?? null })
      : rejectedMessage({ ...slot, reason: r.rejection_reason });
    result = await provider.sendText(phone, body);
  } else {
    templateName = approved ? "reserva_confirmada" : "solicitud_rechazada";
    const name = firstName(r.customers.full_name);
    const params = approved ? [name, slotText(slot), courtName] : [name, slotText(slot)];
    body = renderTemplate(templateName, params);
    result = await provider.sendTemplate(phone, templateName, params);
  }

  if (!result.sent) return { message: `WhatsApp no lo envió: ${result.reason}` };

  await storeOutbound(admin, {
    waMessageId: result.waMessageId,
    phoneE164: phone,
    customerId: r.customer_id,
    requestId: r.id,
    body,
    templateName,
  });
  revalidatePath("/solicitudes");
  return { ok: true, message: "Mensaje enviado por WhatsApp." };
}
