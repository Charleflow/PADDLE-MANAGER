import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Cierra la sesión y vuelve al login, pasando el motivo si lo hay. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const error = request.nextUrl.searchParams.get("error");
  const url = new URL("/login", request.url);
  if (error === "sin-acceso") url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}
