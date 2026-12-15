"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { parseDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/features/auth/schemas";
import { userAccessSchema } from "./schemas";

/** El dueño cambia el rol de un usuario o lo activa/desactiva. */
export async function updateUserAccess(_prev: FormState, formData: FormData): Promise<FormState> {
  await requirePermission("manageSettings");

  const parsed = userAccessSchema.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
    active: formData.get("active"),
  });
  if (!parsed.success) return { message: "Datos inválidos" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ role: parsed.data.role, active: parsed.data.active })
    .eq("id", parsed.data.userId)
    .select("id");

  if (error) {
    if (error.hint === "last_owner") return { message: error.message };
    return { message: parseDbError(error).message };
  }
  if (!data?.length) return { message: "No se encontró el usuario" };

  revalidatePath("/configuracion/usuarios");
  return { ok: true, message: "Guardado" };
}
