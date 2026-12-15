# Publicar Padel Manager (paso 11)

Guía para dejar la app en internet: base de datos en **Supabase**, app en **Vercel**, código en
**GitHub**. Las cuentas y las claves las creás vos; acá no hay ninguna clave cargada.

Tiempo estimado: 30 a 45 minutos. Costo: los planes gratuitos de Supabase y Vercel alcanzan para empezar
(ver "Límites del plan gratuito" al final).

---

## 1. Crear el proyecto en Supabase

1. Entrá a [supabase.com](https://supabase.com) y creá una cuenta (podés entrar con GitHub).
2. **New project**:
   - Nombre: `padel-manager`.
   - Contraseña de la base: generá una larga y **guardala** en un gestor de contraseñas. Se pide en el paso 2.
   - Región: **South America (São Paulo)**, la más cercana a Jujuy.
3. Cuando termine de crearse, anotá el **Project ref**: es el código que aparece en la dirección del panel
   (`https://supabase.com/dashboard/project/<project-ref>`).

## 2. Subir las tablas y reglas (migraciones)

En tu computadora, dentro de la carpeta del proyecto:

```bash
npx supabase login                               # abre el navegador para autorizar
npx supabase link --project-ref <project-ref>    # pide la contraseña de la base del paso 1
npx supabase db push                             # crea tablas, funciones y permisos
```

`db push` aplica solo las migraciones de `supabase/migrations`. **No** carga los datos de ejemplo
(`seed.sql`): la base de producción arranca vacía, con las 2 canchas y el horario 14:00 a 00:00 que
crean las migraciones.

Cada vez que un paso nuevo agregue una migración, se repite `npx supabase db push`.

## 3. Configurar el inicio de sesión en Supabase

En el panel del proyecto:

- **Authentication › Sign In / Providers**: desactivar **Allow new users to sign up**. Así nadie puede
  crearse una cuenta solo; los usuarios los agrega el dueño.
- **Authentication › URL Configuration** (se completa después del paso 5, cuando tengas la dirección de
  Vercel):
  - **Site URL**: `https://<tu-app>.vercel.app` (o tu dominio).
  - **Redirect URLs**: agregar `https://<tu-app>.vercel.app/auth/confirmar`.

## 4. Crear el usuario del dueño

**Authentication › Users › Add user › Create new user**: tu email y una contraseña, con
**Auto Confirm User** marcado.

El **primer usuario** que se crea queda como **Dueño** automáticamente; los siguientes entran como
Recepción y el dueño les cambia el rol desde Configuración › Usuarios y roles.

## 5. Publicar la app en Vercel

1. Entrá a [vercel.com](https://vercel.com) con tu cuenta de GitHub.
2. **Add New › Project** › importá el repositorio `PADDLE-MANAGER`. Vercel detecta Next.js solo;
   no cambies los comandos.
3. En **Environment Variables** cargá (los valores salen de Supabase › **Project Settings › API Keys** y
   **Data API**):

   | Variable | De dónde sale |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL (`https://<project-ref>.supabase.co`) |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) |
   | `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_…`). Solo hace falta para WhatsApp. **Nunca** con prefijo `NEXT_PUBLIC_` |

   Las de WhatsApp (`WHATSAPP_*`) se dejan para cuando conectes la cuenta de Meta (paso 8 de esta guía).
4. **Deploy**. Al terminar te da la dirección `https://<tu-app>.vercel.app`.
5. Volvé a Supabase y completá **URL Configuration** del paso 3 con esa dirección.

La app queda en la región de São Paulo (`vercel.json`), cerca de la base, para que responda rápido.

## 6. Comprobar que funciona

1. Abrí `https://<tu-app>.vercel.app/api/health`. Tiene que decir `"ok": true` y `"database": "ok"`.
2. Entrá con el usuario del dueño.
3. En **Configuración**:
   - **Horarios y turnos**: confirmá apertura, cierre y duración.
   - **Canchas**: nombres.
   - **Precios**: cargá los precios reales.
   - **Usuarios y roles**: sumá al personal (se crean en Supabase como en el paso 4 y acá les das el rol).
4. Cargá una solicitud de prueba, aprobala, cobrala y después cancelala para ver todo el circuito.
5. Probá **Olvidé mi contraseña** con tu email: tiene que llegar el correo y el enlace volver a la app.

## 7. Cómo se actualiza de ahora en más

- Todo lo que entra a `main` en GitHub se publica solo en Vercel (en un par de minutos).
- Las ramas `paso-N-…` generan una **vista previa** con su propia dirección, para mirar antes de aprobar.
  Ojo: las vistas previas usan la misma base de producción, porque comparten las variables.
- Si el cambio trae una migración nueva, correr `npx supabase db push` **antes** de pasarlo a `main`.
- En GitHub, pestaña **Actions**, corre la revisión automática (lint, tipos, pruebas de la app y de la base)
  en cada rama. Si sale en rojo, no conviene pasarla a `main`.

## 8. WhatsApp (opcional, cuando quieras)

Seguí **Configuración › WhatsApp** dentro de la app: muestra la dirección del webhook, los pasos en Meta y
las plantillas. Cargá en Vercel `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` y `SUPABASE_SECRET_KEY`, y volvé a desplegar
(**Deployments › Redeploy**).

## 9. Dominio propio (opcional)

Vercel › proyecto › **Settings › Domains** › agregá por ejemplo `reservas.tucomplejo.com.ar` y seguí las
instrucciones de DNS. Después actualizá Site URL y Redirect URLs en Supabase (paso 3).

---

## Seguridad: qué está cubierto

- Toda la información pasa por las reglas de la base (RLS): cada rol ve y hace solo lo que le corresponde,
  aunque alguien intente saltearse la pantalla.
- Nadie puede registrarse solo; los usuarios los crea el dueño.
- Nada se borra: reservas, pagos y solicitudes quedan en el historial; los pagos se anulan con motivo.
- La clave secreta de Supabase solo la usa el servidor (webhook de WhatsApp).
- Cabeceras de seguridad en todas las páginas (no se puede incrustar la app en otro sitio, HTTPS forzado).

## Límites del plan gratuito

- **Supabase**: si el proyecto pasa 7 días sin ningún uso, se pausa y hay que reactivarlo desde el panel.
  Con el uso diario del complejo no debería pasar. El plan gratuito **no incluye copias de seguridad
  automáticas descargables**; para eso, el plan Pro.
- **Correos de Supabase** (recuperar contraseña): el servidor de correo incluido tiene un límite bajo de
  envíos por hora. Alcanza para pocos usuarios; si hiciera falta más, se configura un SMTP propio en
  **Authentication › Emails › SMTP Settings**.
- **Vercel Hobby** es para uso no comercial; para un negocio corresponde el plan Pro. Revisá sus
  condiciones antes de decidir.
