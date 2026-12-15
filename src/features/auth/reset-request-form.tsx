"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requestPasswordReset } from "./actions";
import type { FormState } from "./schemas";

export function ResetRequestForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});

  return (
    <form action={action} className="grid gap-4" noValidate>
      {state.ok ? (
        <Alert variant="success">
          <CheckCircle2 />
          <span>{state.message}</span>
        </Alert>
      ) : (
        <>
          <FormField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            autoFocus
            errors={state.fieldErrors?.email}
          />
          <Button type="submit" size="lg" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Enviar enlace
          </Button>
        </>
      )}
      <Link href="/login" className="text-muted-foreground hover:text-foreground text-center text-sm">
        Volver a ingresar
      </Link>
    </form>
  );
}
