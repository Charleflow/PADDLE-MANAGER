import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { can, type AppRole, type Permission } from "@/lib/roles";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
};

/**
 * Usuario de la sesión actual, validado contra Supabase Auth y con su
 * perfil activo. Si no hay sesión, redirige al login. Se calcula una sola
 * vez por pedido aunque lo llamen varios componentes.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, active")
    .eq("id", claims.sub)
    .maybeSingle();

  // Tiene cuenta pero no es parte del personal (o fue desactivado).
  if (!profile || !profile.active) redirect("/auth/salir?error=sin-acceso");

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    fullName: profile.full_name || (typeof claims.email === "string" ? claims.email : "Usuario"),
    role: profile.role,
  };
});

/** Corta el render y vuelve al inicio si el usuario no tiene el permiso. */
export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!can(user.role, permission)) redirect("/dashboard?error=permiso");
  return user;
}
