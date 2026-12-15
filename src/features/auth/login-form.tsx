"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CircleAlert, Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { signIn } from "./actions";
import type { FormState } from "./schemas";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <form action={action} className="grid gap-4" noValidate>
      {notice && !state.message && (
        <Alert variant="warning">
          <CircleAlert />
          <span>{notice}</span>
        </Alert>
      )}
      {state.message && (
        <Alert variant="destructive">
          <CircleAlert />
          <span>{state.message}</span>
        </Alert>
      )}
      <input type="hidden" name="next" value={next ?? ""} />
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
      <FormField
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.password}
      />
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Ingresar
      </Button>
      <Link href="/recuperar" className="text-muted-foreground hover:text-foreground text-center text-sm">
        Olvidé mi contraseña
      </Link>
    </form>
  );
}
