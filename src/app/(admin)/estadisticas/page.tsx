import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";
import { Guarded } from "@/components/layout/guarded";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Estadísticas" };

export default function Page() {
  return (
    <>
      <PageHeader title="Estadísticas" description="Ocupación e ingresos por período y cancha" />
      <Guarded permission="viewStats">
        <ComingSoon
          step={9}
          features={[
            "Porcentaje de ocupación por cancha, día, semana y mes",
            "Ingresos por período y medio de pago",
            "Horarios más y menos pedidos",
            "Cancelaciones y clientes frecuentes",
          ]}
        />
      </Guarded>
    </>
  );
}
