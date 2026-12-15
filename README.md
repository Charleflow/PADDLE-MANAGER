# Padel Manager

Sistema de administración para un complejo de pádel en San Salvador de Jujuy:
agenda de las dos canchas, solicitudes de reserva, clientes, pagos y estadísticas.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · componentes estilo shadcn/ui ·
Supabase (PostgreSQL + Auth) · Vercel.

## Estado

| Paso | Módulo | Estado |
| --- | --- | --- |
| 0 | Base del proyecto | ✅ |
| 1 | Base de datos (tablas, reglas, RLS) | Pendiente |
| 2 | Login y permisos | Pendiente |
| 3 | Canchas y configuración | Pendiente |
| 4 | Agenda | Pendiente |
| 5 | Clientes | Pendiente |
| 6 | Solicitudes | Pendiente |
| 7 | Reservas, cancelaciones y bloqueos | Pendiente |
| 8 | Pagos | Pendiente |
| 9 | Dashboard y estadísticas | Pendiente |
| 10 | WhatsApp (preparación) | Pendiente |
| 11 | Despliegue | Pendiente |

## Requisitos

- Node.js 22 o superior (`node --version`)
- Git
- Docker Desktop, abierto (solo para la base local, desde el paso 1)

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

## Cómo probar

```bash
npm test          # tests unitarios (turnos, fechas, moneda, teléfonos)
npm run lint      # reglas de estilo de código
npm run typecheck # chequeo de tipos de TypeScript
npm run check     # los tres juntos
npm run build     # compilación de producción, igual que en Vercel
```

## Base de datos local (desde el paso 1)

```bash
npm run db:start   # levanta Supabase en Docker (la primera vez tarda varios minutos)
npm run db:status  # muestra la API URL y la Publishable key para .env.local
npm run db:reset   # recrea la base desde supabase/migrations y supabase/seed.sql
npm run db:test    # tests de la base (pgTAP)
npm run db:types   # regenera los tipos de TypeScript desde la base
npm run db:stop
```

Supabase Studio (panel visual de la base local) queda en http://127.0.0.1:54323.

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
