-- =====================================================================
-- Padel Manager · Paso 1 · Permisos
-- Roles: owner (dueño), admin (administrador), staff (recepción).
-- Row Level Security en todas las tablas: sin sesión de un usuario activo
-- del personal no se lee ni se escribe nada.
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Rol del usuario actual (null si no tiene perfil o está inactivo).
create or replace function private.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.active;
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_app_role() is not null;
$$;

create or replace function private.has_role(variadic roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_app_role() = any (roles), false);
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

-- El navegador nunca usa la clave anónima para datos: se le quita todo.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
-- Nada se borra desde la app: el historial queda siempre.
revoke delete on public.bookings, public.booking_requests, public.payments,
  public.booking_events, public.whatsapp_messages, public.profiles
  from authenticated;
revoke update on public.booking_events from authenticated;
revoke truncate on all tables in schema public from authenticated;

alter table public.profiles enable row level security;
alter table public.club_settings enable row level security;
alter table public.courts enable row level security;
alter table public.price_rules enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_requests enable row level security;
alter table public.payments enable row level security;
alter table public.booking_events enable row level security;
alter table public.whatsapp_messages enable row level security;

-- Perfiles: el personal ve al resto; solo el dueño cambia roles o desactiva.
create policy "personal ve perfiles" on public.profiles
  for select to authenticated using ((select private.is_staff()));
create policy "dueño edita perfiles" on public.profiles
  for update to authenticated
  using ((select private.has_role('owner')))
  with check ((select private.has_role('owner')));

-- Configuración, canchas y precios: todos leen, el dueño edita.
create policy "personal ve configuración" on public.club_settings
  for select to authenticated using ((select private.is_staff()));
create policy "dueño edita configuración" on public.club_settings
  for update to authenticated
  using ((select private.has_role('owner')))
  with check ((select private.has_role('owner')));

create policy "personal ve canchas" on public.courts
  for select to authenticated using ((select private.is_staff()));
create policy "dueño crea canchas" on public.courts
  for insert to authenticated with check ((select private.has_role('owner')));
create policy "dueño edita canchas" on public.courts
  for update to authenticated
  using ((select private.has_role('owner')))
  with check ((select private.has_role('owner')));

create policy "personal ve precios" on public.price_rules
  for select to authenticated using ((select private.is_staff()));
create policy "dueño crea precios" on public.price_rules
  for insert to authenticated with check ((select private.has_role('owner')));
create policy "dueño edita precios" on public.price_rules
  for update to authenticated
  using ((select private.has_role('owner')))
  with check ((select private.has_role('owner')));
create policy "dueño borra precios" on public.price_rules
  for delete to authenticated using ((select private.has_role('owner')));

-- Clientes: todo el personal los carga y edita; solo el dueño borra.
create policy "personal ve clientes" on public.customers
  for select to authenticated using ((select private.is_staff()));
create policy "personal crea clientes" on public.customers
  for insert to authenticated with check ((select private.is_staff()));
create policy "personal edita clientes" on public.customers
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));
create policy "dueño borra clientes" on public.customers
  for delete to authenticated using ((select private.has_role('owner')));

-- Solicitudes: todo el personal las carga; aprobar o rechazar es de admin y dueño.
create policy "personal ve solicitudes" on public.booking_requests
  for select to authenticated using ((select private.is_staff()));
create policy "personal crea solicitudes" on public.booking_requests
  for insert to authenticated
  with check ((select private.is_staff()) and status = 'pending' and booking_id is null);
create policy "admin decide solicitudes" on public.booking_requests
  for update to authenticated
  using ((select private.has_role('owner', 'admin')))
  with check ((select private.has_role('owner', 'admin')));

-- Reservas y bloqueos: todos ven; crear, cancelar y bloquear es de admin y dueño.
create policy "personal ve reservas" on public.bookings
  for select to authenticated using ((select private.is_staff()));
create policy "admin crea reservas" on public.bookings
  for insert to authenticated with check ((select private.has_role('owner', 'admin')));
create policy "admin edita reservas" on public.bookings
  for update to authenticated
  using ((select private.has_role('owner', 'admin')))
  with check ((select private.has_role('owner', 'admin')));

-- Pagos: todo el personal registra; corregir un pago es solo del dueño.
create policy "personal ve pagos" on public.payments
  for select to authenticated using ((select private.is_staff()));
create policy "personal registra pagos" on public.payments
  for insert to authenticated
  with check ((select private.is_staff()) and recorded_by = auth.uid());
create policy "dueño corrige pagos" on public.payments
  for update to authenticated
  using ((select private.has_role('owner')))
  with check ((select private.has_role('owner')));

-- Auditoría: todos leen; cada uno solo registra eventos a su nombre.
create policy "personal ve eventos" on public.booking_events
  for select to authenticated using ((select private.is_staff()));
create policy "personal registra sus eventos" on public.booking_events
  for insert to authenticated
  with check ((select private.is_staff()) and actor_id = auth.uid());

-- WhatsApp: el personal lee; solo el servidor (service_role) escribe.
create policy "personal ve mensajes" on public.whatsapp_messages
  for select to authenticated using ((select private.is_staff()));
