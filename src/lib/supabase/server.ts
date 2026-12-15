import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database.types";

/**
 * Cliente de Supabase para Server Components, Server Actions y rutas de API.
 * Usa la sesión del usuario guardada en cookies, así que RLS aplica sus permisos.
 * Crear uno nuevo en cada pedido; no guardarlo en una variable global.
 */
export async function createClient() {
  // Supabase Auth lee la hora actual para validar la sesión: esto le indica
  // a Next.js que todo lo que sigue se calcula en cada pedido, no al compilar.
  await io();
  const env = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Desde un Server Component no se pueden escribir cookies.
          // El proxy (paso 2) se encarga de refrescar la sesión.
        }
      },
    },
  });
}
