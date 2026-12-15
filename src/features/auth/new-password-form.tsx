"use client";

import { useActionState } from "react";
import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { updatePassword } from "./actions";
import type { FormState } from "./schemas";

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, {});

  return (
    <form action={action} className="grid max-w-sm gap-4" noValidate>
      {state.message && (
        <Alert variant={state.ok ? "success" : "destructive"}>
          {state.ok ? <CheckCircle2 /> : <CircleAlert />}
          <span>{state.message}</span>
        </Alert>
      )}
      <FormField
        label="Contraseña nueva"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.password}
      />
      <FormField
        label="Repetir contraseña"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.confirm}
      />
      <Button type="submit" disabled={pending} className="w-fit">
        {pending && <Loader2 className="animate-spin" />}
        Guardar contraseña
      </Button>
    </form>
  );
}
