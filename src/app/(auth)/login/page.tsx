import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "@/features/auth/login-form";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Ingresar" };

const NOTICES: Record<string, string> = {
  "sin-acceso": "Tu usuario no tiene acceso al sistema. Pedile al dueño que te habilite.",
  enlace: "El enlace venció o ya se usó. Pedí uno nuevo.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Ingresar</CardTitle>
        <CardDescription>Acceso para el personal del complejo</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<Skeleton className="h-64" />}>
          <LoginFormWithParams searchParams={searchParams} />
        </Suspense>
      </CardContent>
    </Card>
  );
}

async function LoginFormWithParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  await connection();
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;
  const notice = !isSupabaseConfigured()
    ? "Falta configurar Supabase en .env.local (ver README)."
    : error
      ? NOTICES[error]
      : undefined;
  return <LoginForm next={next} notice={notice} />;
}
