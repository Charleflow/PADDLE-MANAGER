import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Clientes" };

export default function Page() {
  return (
    <>
      <PageHeader title="Clientes" description="Datos de contacto e historial de cada cliente" />
      <ComingSoon
        step={5}
        features={[
        "Alta y edición de clientes con teléfono para WhatsApp",
        "Búsqueda por nombre o teléfono",
        "Ficha con historial de reservas, cancelaciones y pagos",
        ]}
      />
    </>
  );
}
