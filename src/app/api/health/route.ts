import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";

/** Chequeo simple para Vercel o un monitor externo. No expone secretos. */
export async function GET() {
  await connection();
  return Response.json({
    ok: true,
    supabaseConfigured: isSupabaseConfigured(),
    time: new Date().toISOString(),
  });
}
