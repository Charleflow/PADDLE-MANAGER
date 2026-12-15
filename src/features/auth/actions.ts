"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/redirects";
import { newPasswordSchema, resetRequestSchema, signInSchema, type FormState } from "./schemas";

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    // Mismo mensaje para email inexistente o contraseña mala: no revela qué cuentas existen.
    return { message: "Email o contraseña incorrectos" };
  }

  redirect(safeNextPath(parsed.data.next));
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/confirmar?next=/cuenta/contrasena`,
  });

  // Siempre la misma respuesta, exista o no la cuenta.
  return {
    ok: true,
    message: "Si el email corresponde a un usuario, te llega un enlace para crear una contraseña nueva.",
  };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") {
      return { message: "La contraseña nueva tiene que ser distinta de la actual" };
    }
    if (error.code === "weak_password") {
      return { message: "La contraseña es demasiado débil. Probá con una más larga." };
    }
    return { message: "No se pudo cambiar la contraseña. Volvé a intentar." };
  }
  return { ok: true, message: "Listo, tu contraseña quedó actualizada." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
