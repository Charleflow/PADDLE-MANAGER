# Padel Manager

Sistema de administración para un complejo de pádel en San Salvador de Jujuy:
agenda de las dos canchas, solicitudes de reserva, clientes, pagos y estadísticas.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · componentes estilo shadcn/ui ·
Supabase (PostgreSQL + Auth) · Vercel.

## Estado

| Paso | Módulo | Estado |
| --- | --- | --- |
| 0 | Base del proyecto | ✅ |
| 1 | Base de datos (tablas, reglas, RLS) | ✅ |
| 2 | Login y permisos | ✅ |
| 3 | Canchas y configuración | ✅ |
| 4 | Agenda | ✅ |
| 5 | Clientes | ✅ |
| 6 | Solicitudes | ✅ |
| 7 | Reservas, cancelaciones y bloqueos | ✅ |
| 8 | Pagos | ✅ |
| 9 | Dashboard y estadísticas | ✅ |
| 10 | WhatsApp (preparación) | ✅ |
| 11 | Despliegue | Pendiente |

## Requisitos

- Node.js 22 o superior (`node --version`)
- Git
- Docker Desktop, abierto (para la base de datos local)

El CLI de Supabase viene incluido como dependencia del proyecto: no hace falta instalarlo aparte.

## Cómo ejecutar el paso 0

```bash
git clone <url-del-repositorio> padel-manager
cd padel-manager
npm install
cp .env.example .env.local      # en Windows: copy .env.example .env.local
npm run dev
```

Abrí http://localhost:3000. Deberías ver:

- Los 5 turnos de hoy en hora de Jujuy: 14:00 a 16:00 … 22:00 a 00:00.
- Un monto con formato argentino: $ 12.500,00.
- "Conexión a Supabase: Falta completar .env.local". Es lo esperado hasta el paso 1.

Para probar en celular: en el navegador de la computadora abrí las herramientas de desarrollo
(F12) y activá la vista de dispositivo móvil.

También podés abrir http://localhost:3000/api/health, que responde un JSON con `"ok": true`.

## Cómo probar el login (paso 2)

Con la base local levantada y `.env.local` completo (ver "Base de datos local"):

```bash
npm run dev
```

1. Abrí http://localhost:3000: te manda a `/login`.
2. Entrá con `dueno@padel.local` / `padel-local-123`. Vas al inicio con los turnos de hoy.
3. En Configuración > Usuarios probá cambiar roles. Si intentás quitarte el rol de dueño, el sistema lo
   impide: siempre tiene que quedar un dueño activo.
4. Salí y entrá con `recepcion@padel.local`: no ves Estadísticas ni Configuración, y si escribís
   `/configuracion` en la barra te devuelve al inicio con un aviso.
5. Para ver la versión celular, abrí las herramientas de desarrollo (F12) y activá la vista móvil.

**Recuperar contraseña en local:** los emails no salen a Internet; los ves en Mailpit,
http://127.0.0.1:54324.

## Cómo probar la configuración (paso 3)

Entrá como dueño y abrí Configuración:

- **Canchas:** agregá una, cambiale el nombre o ponela fuera de servicio. Una cancha fuera de servicio
  no acepta reservas ni bloqueos nuevos. Las canchas no se borran, para no perder el historial.
- **Horarios y turnos:** cambiá apertura, cierre o duración y mirá a la derecha cómo quedan los turnos
  antes de guardar. Si definís un plazo de vencimiento, las solicitudes nuevas vencen solas.
- **Precios:** cargá reglas por franja horaria, día y cancha. La grilla de abajo muestra el precio de
  cada turno y avisa si queda alguno sin precio. Si dos reglas se pisan, gana la más específica
  (cancha puntual, después día puntual, después la franja más corta).

## Cómo probar la agenda (paso 4)

Abrí Agenda (`/agenda`):

- **Día:** las canchas en columnas (en celular, una pestaña por cancha). Cada turno muestra si está libre
  (con su precio), reservado o bloqueado. Un globito naranja indica solicitudes pendientes para ese turno.
  Tocá un turno para ver el detalle: cliente, teléfono con botón de WhatsApp, precio, pagado y saldo.
- **Bloquear:** como dueño o administrador, tocá un turno libre, escribí el motivo y bloquealo. Para
  quitarlo, tocá el bloqueo. Recepción ve la agenda pero no puede bloquear.
- **Semana:** un punto por cancha en cada turno (lleno = reservado, gris = bloqueado).
- **Mes:** reservas y ocupación de cada día. Tocá un día para ir a su vista diaria.
- Las flechas, el botón Hoy y el selector de fecha cambian de día, semana o mes. La URL guarda la vista
  (`/agenda?vista=semana&fecha=2026-12-15`), así que se puede compartir o dejar en favoritos.

## Cómo probar clientes (paso 5)

Abrí Clientes (`/clientes`). Todos los roles pueden ver, crear y editar clientes.

- **Buscar:** por nombre (`mart`) o por parte del teléfono (`410 0003`). Cada fila muestra la próxima
  reserva, si tiene solicitudes pendientes y cuánto debe.
- **Nuevo cliente:** el teléfono se acepta como lo dicta la gente (`0388 15-412-3456`, `388 4123456`) y se
  guarda como `+5493884123456`, el formato que usa WhatsApp. Si el teléfono ya es de otro cliente, avisa y
  ofrece ir a su ficha, para no duplicarlo.
- **Ficha:** totales (reservas, canceladas, no vino, pagado, debe), botones de WhatsApp y llamar, y el
  historial de reservas (incluidas las canceladas con su motivo), solicitudes y pagos. Desde la agenda,
  tocar el nombre de una reserva abre esta ficha.
- Los clientes no se borran: su historial de reservas y pagos se conserva siempre.

## Cómo probar solicitudes (paso 6)

Abrí Solicitudes (`/solicitudes`). Con los datos de ejemplo hay 4 pendientes.

- **Nueva solicitud:** cargá un pedido que llegó por WhatsApp, teléfono o en persona. Poné el teléfono: si
  ya es de un cliente se usa su ficha; si no, con el nombre se crea el cliente. Elegí fecha, turno (solo
  aparecen los que no empezaron) y cancha o "Cualquiera". Desde la ficha de un cliente, el botón
  "Nueva solicitud" la abre con el cliente ya elegido. Todos los roles pueden cargar solicitudes.
- **Bandeja:** las pendientes, agrupadas por día. Cada una muestra si hay cancha libre, quién ocupa cada
  cancha, el precio de cada una y si otra solicitud pide el mismo horario.
- **Aprobar** (dueño o administrador): propone la cancha pedida o la primera libre, con su precio
  (editable). Si cambiás de cancha, avisa que el cliente pidió otra. Al confirmar se crea la reserva; si
  justo alguien ocupó ese turno, la base lo impide y se muestra el error.
- **Rechazar:** con un motivo opcional.
- Después de aprobar o rechazar aparece el mensaje para el cliente y el botón **Avisar por WhatsApp**, que
  abre WhatsApp con el texto escrito (todavía sin la API: lo enviás vos).
- **Historial:** las aprobadas, rechazadas y vencidas, con quién y cuándo las resolvió.
- Las solicitudes cuyo turno ya empezó (o que pasaron el plazo configurado en Horarios) pasan a vencidas
  al abrir la bandeja.

## Cómo probar reservas (paso 7)

Como dueño o administrador:

- **Cargar una reserva a mano:** en la agenda tocá un turno libre y "Cargar reserva" (llega con día, turno,
  cancha y precio ya elegidos), o andá a Reservas > Nueva reserva. Al cambiar la fecha se actualizan los
  turnos y las canchas libres. El cliente se busca por teléfono o se crea, igual que en solicitudes.
- **Ficha de la reserva** (`/reservas/<id>`, también desde la agenda con "Ver reserva"): precio, pagado,
  saldo, nota e historial de cambios con quién los hizo.
- **Modificar:** cambiar día, turno, cancha, precio o nota. Si el nuevo horario está ocupado, la base lo
  impide y se muestra el error.
- **Cancelar** con motivo: el turno queda libre y la reserva se guarda como cancelada (aparece en la ficha
  del cliente). Los bloqueos se quitan igual.
- **Bloquear horarios:** Reservas > Bloquear horarios. Uno o varios turnos seguidos, en una o más canchas.
  Si alguna está ocupada no se bloquea ninguna y se dice cuál.
- **Listado:** pestañas Próximas, Pasadas, Canceladas y Bloqueos, con filtro por cancha y día.

Recepción ve todo, y cuando el turno ya empezó marca si **jugaron** o **no vinieron** (puede corregirlo),
pero no carga, modifica ni cancela reservas.

## Cómo probar pagos (paso 8)

- **Cobrar:** en la ficha de una reserva (Reservas o la agenda > "Ver reserva") está la sección Pagos. Propone
  seña si no pagó nada o el saldo que falta, con el monto ya cargado. Elegí el medio (efectivo,
  transferencia, Mercado Pago, tarjeta u otro) y una nota opcional. Todos los roles cobran.
- **Controles:** no deja cobrar más que el saldo ni devolver más de lo cobrado, y no deja cobrar una
  reserva cancelada. Queda registrado quién cobró.
- **Cancelada con seña:** aparece "A devolver". Se registra la devolución, o el dueño/administrador marca
  **Retener seña** si la política es quedarse con ella (se puede deshacer).
- **Anular un pago** cargado por error: solo el dueño, con motivo. No se borra: queda tachado y deja de
  contar en saldos y caja.
- **Pagos > Caja del día:** cobrado, devuelto y neto, por medio de pago y con cada movimiento. Las flechas
  cambian de día.
- **Pagos > Por cobrar y devolver:** reservas de hoy o anteriores que deben plata y canceladas con seña a
  devolver.

## Cómo probar el dashboard y las estadísticas (paso 9)

Los datos de ejemplo incluyen un mes de historial (días -30 a -2) con reservas, cancelaciones, ausencias y
cobros inventados, para que los gráficos tengan algo que mostrar.

- **Inicio:** reservas y turnos libres de hoy, solicitudes pendientes y lo cobrado hoy. "Para atender"
  avisa solicitudes para las próximas 24 horas, turnos terminados sin marcar asistencia, reservas que
  deben plata y señas por devolver; cada aviso lleva a donde se resuelve. Cada turno de hoy abre su reserva.
- **Estadísticas** (dueño y administrador): períodos rápidos (7 días, 30 días, este mes, mes anterior) o
  fechas a elección. Muestra ocupación, cobrado neto, reservas, precio promedio, cancelaciones y ausencias;
  gráficos de ocupación y cobros por día (pasá el mouse para ver cada valor); qué horarios se llenan por
  día de la semana; ocupación por cancha, cobros por medio de pago y clientes frecuentes. Abajo, los datos
  por día en una tabla.
- La ocupación es minutos reservados sobre minutos disponibles, sin contar los bloqueados.

## Cómo probar WhatsApp (paso 10)

La integración con WhatsApp Cloud API queda lista pero **apagada**: sin credenciales la app funciona igual y
los avisos se mandan con el botón "Avisar por WhatsApp" (abre el chat con el texto escrito).

- **Configuración › WhatsApp** (dueño): muestra qué variables están cargadas (nunca su valor), la URL del
  webhook, los pasos para conectar la cuenta de Meta y las plantillas a crear.
- **Solicitudes › WhatsApp:** bandeja con los mensajes que llegan. "Cargar solicitud" abre el formulario con
  el teléfono, el nombre y el mensaje; al guardarla, el mensaje queda atendido y vinculado. Si no era un
  pedido, "Marcar atendido". Si el teléfono es de un cliente, se muestra su nombre.
- Con `WHATSAPP_ACCESS_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID` cargadas, al aprobar o rechazar aparece
  "Enviar desde la app": dentro de las 24 h del último mensaje del cliente va como texto; si no, con la
  plantilla aprobada en Meta. Queda registrado y no se manda dos veces.

Probar la bandeja en local sin cuenta de Meta: agregá a `.env.local` un secreto y un token cualquiera
(solo para tu máquina) y la clave secreta local de Supabase (`npm run db:status` › "Secret key"):

```bash
SUPABASE_SECRET_KEY=<Secret key de db:status>
WHATSAPP_APP_SECRET=prueba-local
WHATSAPP_VERIFY_TOKEN=prueba-local
```

Con la app corriendo (`npm run dev`), simulá un mensaje firmado como lo firma Meta:

```bash
node --env-file=.env.local scripts/simular-webhook.mjs "+54 9 388 412-3456" "Hola, ¿hay turno mañana a las 20?" "Martina"
```

Y aparece en Solicitudes › WhatsApp. También podés comprobar la verificación de Meta:
`curl "http://localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=prueba-local&hub.challenge=123"`
devuelve `123`. Un aviso sin firma válida devuelve 401.

## Cómo probar

```bash
npm test          # tests unitarios (turnos, fechas, moneda, teléfonos)
npm run lint      # reglas de estilo de código
npm run typecheck # chequeo de tipos de TypeScript
npm run check     # los tres juntos
npm run build     # compilación de producción, igual que en Vercel
```

## Base de datos local (paso 1)

Necesitás Docker Desktop abierto.

```bash
npm run db:start   # levanta Supabase en Docker (la primera vez tarda varios minutos)
npm run db:status  # muestra "API URL" y "Publishable key"
```

Copiá esos dos valores en `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<la Publishable key que muestra db:status>
```

Reiniciá `npm run dev`: la tarjeta "Conexión a Supabase" pasa a "Configurada".

Otros comandos:

```bash
npm run db:reset   # borra la base local y la recrea desde migraciones + datos de prueba
npm run db:test    # tests de la base (pgTAP): superposición, permisos, saldos
npm run db:types   # regenera src/types/database.types.ts después de cambiar el esquema
npm run db:stop
```

Supabase Studio (panel visual de la base local) queda en http://127.0.0.1:54323.

### Usuarios de prueba (solo base local)

Contraseña para los tres: `padel-local-123`

| Email | Rol |
| --- | --- |
| dueno@padel.local | Dueño: todo, incluida la configuración y los usuarios |
| admin@padel.local | Administrador: aprueba, cancela, bloquea, carga reservas |
| recepcion@padel.local | Recepción: ve la agenda, carga clientes, solicitudes y pagos |

Los datos de prueba (`supabase/seed.sql`) se arman alrededor del día de hoy: reservas en las dos canchas,
un bloqueo, una cancelada, solicitudes pendientes (una choca con una reserva) y pagos. Los precios de
ejemplo ($ 24.000 y $ 30.000) son inventados para probar.

### Qué garantiza la base

- **No hay reservas superpuestas** en una misma cancha: lo impide una restricción de PostgreSQL
  (`bookings_no_overlap`), así que vale aunque dos personas confirmen a la vez. Un turno 16 a 18 y otro
  18 a 20 no chocan. Los bloqueos cuentan como ocupado.
- **Las cancelaciones no se borran**: cambian de estado y guardan fecha, motivo y quién canceló. Nadie
  puede borrar reservas, solicitudes ni pagos desde la app.
- **Solicitudes separadas de reservas**: `booking_requests` guarda lo pedido (pueden pisarse entre sí) y
  `approve_request()` crea la reserva confirmada solo si el horario está libre.
- **Permisos en la base** (Row Level Security): sin sesión de un usuario del personal no se ve nada.
- **Auditoría**: aprobar, rechazar, cancelar y bloquear queda en `booking_events` con quién lo hizo.
- **El primer usuario** que se cree en un proyecto nuevo queda como dueño; los siguientes, como recepción.

### Operaciones disponibles (funciones SQL)

| Función | Quién | Qué hace |
| --- | --- | --- |
| `approve_request(solicitud, cancha?, precio?, notas?)` | dueño, admin | Crea la reserva y aprueba la solicitud |
| `reject_request(solicitud, motivo?)` | dueño, admin | Rechaza la solicitud |
| `create_booking(cancha, cliente, inicio, fin, precio?, notas?)` | dueño, admin | Carga una reserva a mano |
| `create_block(cancha, inicio, fin, motivo?)` | dueño, admin | Bloquea un horario |
| `cancel_booking(reserva, motivo?)` | dueño, admin | Cancela una reserva o quita un bloqueo |
| `expire_requests()` | personal | Vence solicitudes cuyo horario o plazo ya pasó |
| `quote_price(cancha, inicio)` | personal | Precio de un turno según las reglas |
| `price_matrix()` | personal | Precio de cada turno por día y cancha |
| `occupancy_stats(desde, hasta)` | personal | Minutos disponibles, bloqueados y reservados por día y cancha |
| `revenue_stats(desde, hasta)` | personal | Ingresos y devoluciones por día y medio de pago |

Vista `booking_balances`: precio, cobrado y saldo de cada reserva.

## Estructura

```text
src/
  app/            rutas (páginas y API)
  components/ui/  componentes base (botón, tarjeta, etiqueta)
  config/         valores por defecto del complejo
  lib/            fechas, moneda, teléfonos, variables de entorno, clientes de Supabase
  types/          tipos generados de la base
supabase/
  config.jsonc    configuración local (registro público desactivado)
  migrations/     SQL versionado
  seed.sql        datos de prueba locales
  tests/          tests de la base
tests/unit/       tests de Vitest
```

Arquitectura completa: ver el documento "Padel Manager: arquitectura y estructura".

## Al pasar a producción (paso 11)

En el panel de Supabase del proyecto real:

- Authentication > Sign In / Providers: desactivar "Allow new users to sign up".
- Authentication > URL Configuration: poner la URL de Vercel como Site URL y agregar
  `https://<tu-dominio>/auth/confirmar` en Redirect URLs.
- El primer usuario que crees queda como dueño.
- WhatsApp (opcional): cargar en Vercel las variables `WHATSAPP_*` y `SUPABASE_SECRET_KEY`, y seguir
  Configuración › WhatsApp.

## Convenciones

- Fechas: se guardan como `timestamptz` y se muestran en `America/Argentina/Jujuy`.
- Dinero: enteros en centavos de ARS; se muestran como `$ 12.500,00`.
- Teléfonos: formato E.164 (`+5493884123456`), tratados como celulares de WhatsApp.
- Código en inglés, interfaz en español.

## Componentes de interfaz

Los componentes de `src/components/ui` siguen el formato de shadcn/ui y `components.json` está
configurado, así que podés sumar otros con:

```bash
npx shadcn add dialog
```

## Nota sobre dependencias

`package.json` fija `@babel/core` en 7.29.19 (campo `overrides`): la versión 7.29.20 publicada en npm
pide un `@babel/helpers` que todavía no existe y rompe `npm install`. Se puede quitar el override
cuando npm publique la versión que falta.
