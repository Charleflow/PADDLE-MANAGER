import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Meta firma cada aviso del webhook con el secreto de la app:
 * cabecera X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(cuerpo crudo).
 * Se compara en tiempo constante. El cuerpo tiene que ser el original, sin parsear.
 */
export function verifySignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  let received: Buffer;
  try {
    received = Buffer.from(header.slice("sha256=".length), "hex");
  } catch {
    return false;
  }
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/** Para pruebas y para el script de simulación. */
export function signBody(rawBody: string, appSecret: string): string {
  return `sha256=${createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")}`;
}
