"use client";

import { useActionState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/features/auth/schemas";
import { APP_ROLES, ROLE_LABELS, type AppRole } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { updateUserAccess } from "./actions";

export function UserAccessForm({
  userId,
  role,
  active,
}: {
  userId: string;
  role: AppRole;
  active: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateUserAccess, {});

  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="userId" value={userId} />
      <label className="sr-only" htmlFor={`role-${userId}`}>
        Rol
      </label>
      <select
        id={`role-${userId}`}
        name="role"
        defaultValue={role}
        className="border-input focus-visible:ring-ring/50 h-9 rounded-md border bg-transparent px-2 text-sm outline-none focus-visible:ring-[3px]"
      >
        {APP_ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={active} className="accent-primary size-4" />
        Activo
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : state.ok ? <Check /> : null}
        Guardar
      </Button>
      {state.message && (
        <span className={cn("w-full text-sm", state.ok ? "text-primary" : "text-destructive")} role="status">
          {state.message}
        </span>
      )}
    </form>
  );
}
