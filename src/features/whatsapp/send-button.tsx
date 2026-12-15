"use client";

import { useActionState } from "react";
import { Loader2, Send } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/features/auth/schemas";
import { sendDecisionMessage } from "./actions";

/** Envía el aviso por la API de WhatsApp (solo se muestra si está configurada). */
export function SendDecisionButton({ requestId, alreadySent }: { requestId: string; alreadySent: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(sendDecisionMessage, {});
  if (alreadySent || state.ok) {
    return <p className="text-sm font-medium">{state.message ?? "Ya se le avisó por WhatsApp."}</p>;
  }
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="id" value={requestId} />
      <Button type="submit" size="sm" className="w-fit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />} Enviar desde la app
      </Button>
      <FormMessage state={state} />
    </form>
  );
}
