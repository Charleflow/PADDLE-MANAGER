import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { parseWebhook } from "@/lib/whatsapp/parse";
import { CloudApiProvider, NoopProvider } from "@/lib/whatsapp/provider";
import { signBody, verifySignature } from "@/lib/whatsapp/signature";
import { insideServiceWindow, renderTemplate } from "@/lib/whatsapp/templates";

// Forma del aviso que manda Meta (datos inventados para la prueba).
const payload = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: "0",
      changes: [
        {
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: { display_phone_number: "5493880000000", phone_number_id: "123" },
            contacts: [{ wa_id: "5493884123456", profile: { name: "Martina" } }],
            messages: [
              {
                id: "wamid.A",
                from: "5493884123456",
                timestamp: "1797350400",
                type: "text",
                text: { body: "Hola! Hay turno mañana 18hs?" },
              },
              { id: "wamid.B", from: "5493884123456", type: "image", image: { id: "x" } },
              { id: "wamid.C", from: "5493884123456", type: "button", button: { text: "Confirmo" } },
            ],
            statuses: [{ id: "wamid.OUT", status: "delivered", recipient_id: "5493884123456" }],
          },
        },
      ],
    },
  ],
};

describe("firma del webhook", () => {
  const secret = "secreto-de-prueba";
  const body = JSON.stringify(payload);

  it("acepta un aviso firmado con el secreto", () => {
    expect(verifySignature(body, signBody(body, secret), secret)).toBe(true);
  });
  it("rechaza otro secreto, un cuerpo cambiado o sin firma", () => {
    expect(verifySignature(body, signBody(body, "otro"), secret)).toBe(false);
    expect(verifySignature(body + " ", signBody(body, secret), secret)).toBe(false);
    expect(verifySignature(body, null, secret)).toBe(false);
    expect(verifySignature(body, "sha256=zz", secret)).toBe(false);
    expect(verifySignature(body, "md5=abc", secret)).toBe(false);
  });
});

describe("lectura del aviso", () => {
  it("saca mensajes y estados", () => {
    const { messages, statuses } = parseWebhook(payload);
    expect(messages).toHaveLength(3);
    expect(messages[0]).toEqual({
      waMessageId: "wamid.A",
      phoneE164: "+5493884123456",
      name: "Martina",
      body: "Hola! Hay turno mañana 18hs?",
      sentAt: new Date(1797350400 * 1000).toISOString(),
    });
    expect(messages[1].body).toBe("[image]");
    expect(messages[2].body).toBe("Confirmo");
    expect(statuses).toEqual([{ waMessageId: "wamid.OUT", status: "delivered" }]);
  });
  it("ignora lo que no es de WhatsApp o viene roto", () => {
    expect(parseWebhook({ object: "page", entry: [] })).toEqual({ messages: [], statuses: [] });
    expect(parseWebhook("hola")).toEqual({ messages: [], statuses: [] });
    expect(
      parseWebhook({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { messages: [{ nada: 1 }] } }] }] }),
    ).toEqual({ messages: [], statuses: [] });
  });
});

describe("plantillas", () => {
  it("arma el texto con los parámetros", () => {
    expect(renderTemplate("reserva_confirmada", ["Martina", "martes 15/12 de 18:00 a 20:00", "Cancha 1"])).toBe(
      "¡Hola Martina! Tu reserva quedó confirmada para el martes 15/12 de 18:00 a 20:00 en Cancha 1. ¡Te esperamos!",
    );
  });
  it("ventana de 24 horas", () => {
    const now = new Date("2026-12-15T20:00:00Z");
    expect(insideServiceWindow(null, now)).toBe(false);
    expect(insideServiceWindow("2026-12-15T10:00:00Z", now)).toBe(true);
    expect(insideServiceWindow("2026-12-14T19:59:00Z", now)).toBe(false);
  });
});

describe("envío", () => {
  const config = { accessToken: "token", phoneNumberId: "123", graphVersion: "v26.0", templateLanguage: "es_AR" };

  it("sin credenciales no manda nada", async () => {
    expect(await new NoopProvider().sendText()).toEqual({ sent: false, reason: "WhatsApp no está configurado" });
  });

  it("manda texto a la Graph API", async () => {
    const fetchMock = vi.fn(async () => Response.json({ messages: [{ id: "wamid.NEW" }] }));
    const result = await new CloudApiProvider(config, fetchMock as unknown as typeof fetch).sendText("+5493884123456", "Hola");
    expect(result).toEqual({ sent: true, waMessageId: "wamid.NEW" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://graph.facebook.com/v26.0/123/messages");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token");
    expect(JSON.parse(init.body as string)).toMatchObject({
      messaging_product: "whatsapp",
      to: "5493884123456",
      type: "text",
      text: { body: "Hola" },
    });
  });

  it("manda plantillas con sus parámetros", async () => {
    const fetchMock = vi.fn(async () => Response.json({ messages: [{ id: "wamid.T" }] }));
    await new CloudApiProvider(config, fetchMock as unknown as typeof fetch).sendTemplate("+549388", "reserva_confirmada", ["A", "B"]);
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.template).toEqual({
      name: "reserva_confirmada",
      language: { code: "es_AR" },
      components: [{ type: "body", parameters: [{ type: "text", text: "A" }, { type: "text", text: "B" }] }],
    });
  });

  it("devuelve el error de Meta", async () => {
    const fetchMock = vi.fn(async () => Response.json({ error: { message: "Template not approved", code: 132001 } }, { status: 400 }));
    const result = await new CloudApiProvider(config, fetchMock as unknown as typeof fetch).sendText("+549388", "x");
    expect(result).toEqual({ sent: false, reason: "Template not approved" });
  });
});
