import "server-only";
import { getSendConfig, type WhatsAppConfig } from "./config";

export type SendResult = { sent: true; waMessageId: string } | { sent: false; reason: string };

/**
 * Cómo se mandan los mensajes. Hoy hay dos: la API oficial (con credenciales)
 * y uno que no manda nada (sin credenciales). Así el resto de la app no cambia
 * cuando se conecte WhatsApp, ni si mañana se usa otro proveedor.
 */
export interface MessagingProvider {
  readonly enabled: boolean;
  sendText(toE164: string, body: string): Promise<SendResult>;
  sendTemplate(toE164: string, template: string, params: string[]): Promise<SendResult>;
}

export class NoopProvider implements MessagingProvider {
  readonly enabled = false;
  async sendText(): Promise<SendResult> {
    return { sent: false, reason: "WhatsApp no está configurado" };
  }
  async sendTemplate(): Promise<SendResult> {
    return { sent: false, reason: "WhatsApp no está configurado" };
  }
}

export class CloudApiProvider implements MessagingProvider {
  readonly enabled = true;
  constructor(
    private readonly config: WhatsAppConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async post(payload: Record<string, unknown>): Promise<SendResult> {
    const url = `https://graph.facebook.com/${this.config.graphVersion}/${this.config.phoneNumberId}/messages`;
    try {
      const res = await this.fetchImpl(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", ...payload }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        messages?: { id: string }[];
        error?: { message?: string; code?: number };
      };
      if (!res.ok || !data.messages?.[0]?.id) {
        return { sent: false, reason: data.error?.message ?? `WhatsApp respondió ${res.status}` };
      }
      return { sent: true, waMessageId: data.messages[0].id };
    } catch (e) {
      return { sent: false, reason: e instanceof Error ? e.message : "No se pudo conectar con WhatsApp" };
    }
  }

  sendText(toE164: string, body: string) {
    return this.post({ to: toE164.replace(/\D/g, ""), type: "text", text: { preview_url: false, body } });
  }

  sendTemplate(toE164: string, template: string, params: string[]) {
    return this.post({
      to: toE164.replace(/\D/g, ""),
      type: "template",
      template: {
        name: template,
        language: { code: this.config.templateLanguage },
        components: params.length
          ? [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }]
          : undefined,
      },
    });
  }
}

export function getMessagingProvider(): MessagingProvider {
  const config = getSendConfig();
  return config ? new CloudApiProvider(config) : new NoopProvider();
}
