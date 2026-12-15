-- =====================================================================
-- Padel Manager · Paso 1 · Esquema principal
-- Tablas, tipos y la regla que impide reservas superpuestas.
-- Convenciones: horarios en timestamptz, dinero en centavos (bigint),
-- nada se borra: las cancelaciones cambian de estado.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.app_role as enum ('owner', 'admin', 'staff');
create type public.booking_kind as enum ('reservation', 'block');
create type public.booking_status as enum ('confirmed', 'cancelled', 'completed', 'no_show');
create type public.request_status as enum ('pending', 'approved', 'rejected', 'expired', 'withdrawn');
create type public.request_source as enum ('whatsapp', 'phone', 'in_person', 'manual');
create type public.payment_method as enum ('cash', 'transfer', 'mercado_pago', 'card', 'other');
create type public.payment_type as enum ('deposit', 'balance', 'refund');
create type public.message_direction as enum ('inbound', 'outbound');

-- ---------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Personal con acceso al sistema
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role public.app_role not null default 'staff',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Personal del complejo. El primer usuario creado queda como dueño (owner).';

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Crea el perfil al dar de alta un usuario en Supabase Auth.
-- El primer usuario del sistema queda como dueño; los siguientes como recepción.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('padel_manager_profiles_bootstrap'));
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), ''),
    case when exists (select 1 from public.profiles) then 'staff'::public.app_role
         else 'owner'::public.app_role end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Configuración del complejo (una sola fila)
-- ---------------------------------------------------------------------
create table public.club_settings (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'Padel Manager',
  time_zone text not null default 'America/Argentina/Jujuy',
  open_time time not null default '14:00',
  close_time time not null default '00:00', -- menor o igual a open_time = día siguiente
  slot_minutes integer not null default 120 check (slot_minutes between 15 and 480),
  currency text not null default 'ARS',
  request_expiry_hours integer check (request_expiry_hours > 0), -- null = las solicitudes no vencen solas
  updated_at timestamptz not null default now()
);

create trigger club_settings_updated_at before update on public.club_settings
  for each row execute function public.set_updated_at();

insert into public.club_settings (id) values (1);

-- ---------------------------------------------------------------------
-- Canchas
-- ---------------------------------------------------------------------
create table public.courts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.courts (name, sort_order) values ('Cancha 1', 1), ('Cancha 2', 2);

-- ---------------------------------------------------------------------
-- Precios por turno (se usan desde el paso 3)
-- ---------------------------------------------------------------------
create table public.price_rules (
  id uuid primary key default gen_random_uuid(),
  court_id uuid references public.courts (id) on delete cascade, -- null = todas las canchas
  weekday smallint check (weekday between 0 and 6),              -- 0 = domingo; null = todos los días
  from_time time not null,                                       -- hora de inicio del turno, desde
  to_time time not null,                                         -- hasta (exclusivo); 00:00 = medianoche
  amount_cents bigint not null check (amount_cents >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint price_rules_valid_range check (from_time < to_time or to_time = '00:00')
);

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) > 0),
  phone_e164 text unique check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  notes text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customers_full_name_idx on public.customers (lower(full_name));

create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Reservas confirmadas y bloqueos (con su historial)
-- ---------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts (id),
  kind public.booking_kind not null default 'reservation',
  customer_id uuid references public.customers (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.booking_status not null default 'confirmed',
  price_cents bigint check (price_cents >= 0),
  notes text,
  block_reason text,
  request_id uuid, -- FK agregada después de crear booking_requests
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  cancel_reason text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint bookings_valid_range check (ends_at > starts_at),
  constraint bookings_max_length check (ends_at - starts_at <= interval '12 hours'),
  constraint bookings_reservation_has_customer check (kind = 'block' or customer_id is not null),
  constraint bookings_block_has_no_customer check (kind = 'reservation' or customer_id is null),
  constraint bookings_cancel_fields check ((status = 'cancelled') = (cancelled_at is not null)),

  -- LA REGLA PRINCIPAL: en una misma cancha no puede haber dos reservas o
  -- bloqueos vigentes que se pisen. Rango semiabierto [inicio, fin): un turno
  -- 16-18 no choca con uno 18-20. Las canceladas quedan fuera de la regla.
  constraint bookings_no_overlap exclude using gist (
    court_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelled')
);

create index bookings_court_time_idx on public.bookings (court_id, starts_at);
create index bookings_starts_at_idx on public.bookings (starts_at);
create index bookings_customer_idx on public.bookings (customer_id);

create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Solicitudes de reserva (separadas de las reservas confirmadas)
-- ---------------------------------------------------------------------
create table public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  court_id uuid references public.courts (id), -- null = cualquier cancha
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.request_status not null default 'pending',
  source public.request_source not null default 'manual',
  notes text,
  rejection_reason text,
  booking_id uuid unique references public.bookings (id),
  expires_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint booking_requests_valid_range check (ends_at > starts_at),
  constraint booking_requests_approved_has_booking check ((status = 'approved') = (booking_id is not null))
);

create index booking_requests_pending_idx on public.booking_requests (starts_at) where status = 'pending';
create index booking_requests_customer_idx on public.booking_requests (customer_id);

create trigger booking_requests_updated_at before update on public.booking_requests
  for each row execute function public.set_updated_at();

alter table public.bookings
  add constraint bookings_request_fk foreign key (request_id) references public.booking_requests (id);

-- ---------------------------------------------------------------------
-- Pagos (señas, saldos y devoluciones; montos siempre positivos)
-- ---------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  amount_cents bigint not null check (amount_cents > 0),
  type public.payment_type not null,
  method public.payment_method not null,
  paid_at timestamptz not null default now(),
  notes text,
  recorded_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index payments_booking_idx on public.payments (booking_id);
create index payments_paid_at_idx on public.payments (paid_at);

-- ---------------------------------------------------------------------
-- Auditoría
-- ---------------------------------------------------------------------
create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid references public.bookings (id),
  request_id uuid references public.booking_requests (id),
  action text not null,
  actor_id uuid references public.profiles (id) on delete set null default auth.uid(),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint booking_events_has_target check (booking_id is not null or request_id is not null)
);

create index booking_events_booking_idx on public.booking_events (booking_id);
create index booking_events_request_idx on public.booking_events (request_id);

-- ---------------------------------------------------------------------
-- Mensajes de WhatsApp (se usan desde el paso 10)
-- ---------------------------------------------------------------------
create table public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  direction public.message_direction not null,
  wa_message_id text unique,
  phone_e164 text not null,
  customer_id uuid references public.customers (id),
  request_id uuid references public.booking_requests (id),
  body text,
  template_name text,
  status text not null default 'received',
  raw jsonb,
  created_at timestamptz not null default now()
);

create index whatsapp_messages_phone_idx on public.whatsapp_messages (phone_e164, created_at desc);
