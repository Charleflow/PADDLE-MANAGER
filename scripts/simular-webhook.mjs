// Simula un mensaje de WhatsApp que llega al webhook, firmado como lo firma Meta.
// Sirve para probar la bandeja sin cuenta de Meta.
//
// Uso (con la app corriendo):
//   node --env-file=.env.local scripts/simular-webhook.mjs "+54 9 388 412-3456" "Hola, ¿hay turno mañana a las 18?" "Martina"
//
// Necesita WHATSAPP_APP_SECRET y WHATSAPP_VERIFY_TOKEN en .env.local (en local podés
// poner cualquier texto, por ejemplo "prueba-local"), además de SUPABASE_SECRET_KEY.
// URL por defecto: http://localhost:3000. Otra: WEBHOOK_URL=https://... node ...
import { createHmac, randomUUID } from "node:crypto";

const [phoneArg, text = "Hola, ¿tienen turno mañana a las 18?", name = "Cliente de prueba"] = process.argv.slice(2);
if (!phoneArg) {
  console.error('Falta el teléfono. Ej.: node --env-file=.env.local scripts/simular-webhook.mjs "+5493884123456" "Hola"');
  process.exit(1);
}
const secret = process.env.WHATSAPP_APP_SECRET;
if (!secret) {
  console.error("Falta WHATSAPP_APP_SECRET en .env.local");
  process.exit(1);
}
const base = process.env.WEBHOOK_URL ?? "http://localhost:3000";
const from = phoneArg.replace(/\D/g, "");

const body = JSON.stringify({
  object: "whatsapp_business_account",
  entry: [
    {
      id: "simulado",
      changes: [
        {
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: { display_phone_number: "0", phone_number_id: "simulado" },
            contacts: [{ wa_id: from, profile: { name } }],
            messages: [
              {
                id: `wamid.simulado.${randomUUID()}`,
                from,
                timestamp: String(Math.floor(Date.now() / 1000)),
                type: "text",
                text: { body: text },
              },
            ],
          },
        },
      ],
    },
  ],
});
const signature = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

const url = `${base.replace(/\/$/, "")}/api/webhooks/whatsapp`;
const res = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-Hub-Signature-256": signature },
  body,
});
console.log(res.status, await res.text());
