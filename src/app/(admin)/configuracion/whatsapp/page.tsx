import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { CheckCircle2, CircleDashed } from "lucide-react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requirePermission } from "@/lib/auth";
import { whatsappStatus } from "@/lib/whatsapp/config";
import { TEMPLATES } from "@/lib/whatsapp/templates";

export const metadata: Metadata = { title: "WhatsApp" };

export default function Page() {
  return (
    <>
      <BackLink href="/configuracion">Configuración</BackLink>
      <PageHeader
        title="WhatsApp"
        description="Recibir los pedidos en la app y avisar a los clientes sin salir de ella"
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Status />
      </Suspense>
    </>
  );
}

function Item({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <li className="flex gap-3 py-2.5">
      {ok ? (
        <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" aria-label="Cargada" />
      ) : (
        <CircleDashed className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-label="Falta" />
      )}
      <div className="min-w-0">
        <p className="font-mono text-sm break-all">{label}</p>
        <p className="text-muted-foreground text-xs">{hint}</p>
      </div>
    </li>
  );
}

async function Status() {
  await requirePermission("manageSettings");
  const s = whatsappStatus();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "tu-dominio";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const webhookUrl = `${proto}://${host}/api/webhooks/whatsapp`;

  return (
    <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            Estado
            <Badge variant={s.canReceive ? "default" : "secondary"}>{s.canReceive ? "Recibe" : "No recibe"}</Badge>
            <Badge variant={s.canSend ? "default" : "secondary"}>{s.canSend ? "Envía" : "No envía"}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <p className="text-muted-foreground">
            Las claves se cargan como variables de entorno (en Vercel o en <code>.env.local</code>), nunca en esta
            pantalla. Acá solo se ve si están cargadas, no su valor.
          </p>
          <ul className="divide-y">
            <Item ok={s.accessToken} label="WHATSAPP_ACCESS_TOKEN" hint="Token permanente de un usuario del sistema (para enviar)" />
            <Item ok={s.phoneNumberId} label="WHATSAPP_PHONE_NUMBER_ID" hint="Identificador del número del complejo (para enviar)" />
            <Item ok={s.appSecret} label="WHATSAPP_APP_SECRET" hint="Clave secreta de la app de Meta (verifica que los avisos son de Meta)" />
            <Item ok={s.verifyToken} label="WHATSAPP_VERIFY_TOKEN" hint="Una palabra que inventás vos y repetís en Meta al conectar el webhook" />
            <Item ok={s.secretKey} label="SUPABASE_SECRET_KEY" hint="Para que el webhook guarde los mensajes" />
          </ul>
          <p className="text-muted-foreground text-xs">Versión de la API: {s.graphVersion}</p>
          {!s.canSend && (
            <p className="text-muted-foreground">
              Mientras no esté conectado todo funciona igual: los avisos se mandan con el botón “Avisar por WhatsApp”,
              que abre el chat con el texto listo.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cómo conectarlo</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <ol className="grid list-decimal gap-2 pl-5">
            <li>
              Crear una cuenta de Meta Business y una app de tipo “Empresa” en developers.facebook.com, con el producto
              WhatsApp.
            </li>
            <li>Registrar el número del complejo (no puede estar usándose en la app común de WhatsApp).</li>
            <li>Crear un usuario del sistema en Meta Business y generar un token permanente con permiso de WhatsApp.</li>
            <li>Cargar las variables de la izquierda en Vercel y volver a desplegar.</li>
            <li>
              En la app de Meta › WhatsApp › Configuración, poner como URL del webhook:
              <code className="bg-muted mt-1 block rounded px-2 py-1 text-xs break-all">{webhookUrl}</code>y el mismo
              token de verificación. Suscribirse al campo <code>messages</code>.
            </li>
            <li>Crear las plantillas de abajo en WhatsApp Manager y esperar que Meta las apruebe.</li>
          </ol>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Plantillas para crear en Meta</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm">
          <p className="text-muted-foreground">
            WhatsApp solo deja escribirle libremente a un cliente dentro de las 24 horas desde su último mensaje. Fuera de
            ese plazo la app usa estas plantillas. Crealas con el mismo nombre, categoría “Utilidad” e idioma español
            (Argentina).
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {Object.entries(TEMPLATES).map(([name, t]) => (
              <div key={name} className="grid content-start gap-2 rounded-lg border p-3">
                <p className="font-mono text-xs font-semibold break-all">{name}</p>
                <p className="text-muted-foreground text-xs">{t.description}</p>
                <p className="bg-muted/50 rounded px-2 py-1.5">{t.body}</p>
                <ol className="text-muted-foreground list-none text-xs">
                  {t.params.map((p, i) => (
                    <li key={p}>
                      {`{{${i + 1}}}`} = {p}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
