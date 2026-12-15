import { CheckCircle2, CircleAlert } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import type { FormState } from "@/features/auth/schemas";

/** Mensaje general de un formulario (éxito o error). */
export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <Alert variant={state.ok ? "success" : "destructive"}>
      {state.ok ? <CheckCircle2 /> : <CircleAlert />}
      <span>{state.message}</span>
    </Alert>
  );
}
