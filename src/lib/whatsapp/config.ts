import "server-only";

/**
 * Configuración de WhatsApp Cloud API. Nada es obligatorio: sin credenciales
 * la app funciona y los avisos se mandan a mano con enlaces wa.me.
 */
export type WhatsAppConfig = {
  accessToken: string;
  phoneNumberId: string;
  graphVersion: string;
  /** Idioma de las plantillas aprobadas en Meta. */
  templateLanguage: string;
};

const DEFAULT_GRAPH_VERSION = "v26.0";

const val = (name: string) => process.env[name]?.trim() || null;

/** Para enviar: token y número. null si falta algo. */
export function getSendConfig(): WhatsAppConfig | null {
  const accessToken = val("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = val("WHATSAPP_PHONE_NUMBER_ID");
  if (!accessToken || !phoneNumberId) return null;
  return {
    accessToken,
    phoneNumberId,
    graphVersion: val("WHATSAPP_GRAPH_VERSION") ?? DEFAULT_GRAPH_VERSION,
    templateLanguage: val("WHATSAPP_TEMPLATE_LANGUAGE") ?? "es_AR",
  };
}

/** Para recibir: secreto de la app (firma) y token de verificación. */
export function getWebhookConfig(): { appSecret: string; verifyToken: string } | null {
  const appSecret = val("WHATSAPP_APP_SECRET");
  const verifyToken = val("WHATSAPP_VERIFY_TOKEN");
  if (!appSecret || !verifyToken) return null;
  return { appSecret, verifyToken };
}

/** Qué está cargado, sin mostrar valores (para la pantalla de configuración). */
export function whatsappStatus() {
  return {
    accessToken: Boolean(val("WHATSAPP_ACCESS_TOKEN")),
    phoneNumberId: Boolean(val("WHATSAPP_PHONE_NUMBER_ID")),
    appSecret: Boolean(val("WHATSAPP_APP_SECRET")),
    verifyToken: Boolean(val("WHATSAPP_VERIFY_TOKEN")),
    secretKey: Boolean(val("SUPABASE_SECRET_KEY")),
    graphVersion: val("WHATSAPP_GRAPH_VERSION") ?? DEFAULT_GRAPH_VERSION,
    canSend: getSendConfig() !== null,
    canReceive: getWebhookConfig() !== null && Boolean(val("SUPABASE_SECRET_KEY")),
  };
}
