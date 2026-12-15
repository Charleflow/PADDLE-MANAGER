import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { NewPasswordForm } from "@/features/auth/new-password-form";

export const metadata: Metadata = { title: "Cambiar contraseña" };

export default function Page() {
  return (
    <>
      <PageHeader title="Cambiar contraseña" description="Mínimo 8 caracteres" />
      <Card>
        <CardContent>
          <NewPasswordForm />
        </CardContent>
      </Card>
    </>
  );
}
