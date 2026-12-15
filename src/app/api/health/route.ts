import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { whatsappStatus } from "@/lib/whatsapp/config";

/**
 * Chequeo simple para Vercel o un monitor externo (por ejemplo UptimeRobot).
 * Dice si la base responde y qué está configurado; nunca muestra valores.
 */
export async function GET() {
  await connection();
  const configured = isSupabaseConfigured();
  let database: "ok" | "error" | "sin configurar" = "sin configurar";
  if (configured) {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" },
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      database = res.ok ? "ok" : "error";
    } catch {
      database = "error";
    }
  }
  const wa = whatsappStatus();
  const ok = database === "ok";
  return Response.json(
    {
      ok,
      supabaseConfigured: configured,
      database,
      whatsapp: { receive: wa.canReceive, send: wa.canSend },
      time: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
