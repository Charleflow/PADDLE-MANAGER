import type { Metadata } from "next";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CustomerForm } from "@/features/customers/customer-form";

export const metadata: Metadata = { title: "Nuevo cliente" };

export default function Page() {
  return (
    <>
      <BackLink href="/clientes">Clientes</BackLink>
      <PageHeader title="Nuevo cliente" description="El teléfono sirve para encontrarlo y escribirle por WhatsApp" />
      <Card>
        <CardContent>
          <CustomerForm />
        </CardContent>
      </Card>
    </>
  );
}
