-- =====================================================================
-- Padel Manager · Paso 3 · Precio de un turno
-- Elige la regla de precio activa que corresponde a una cancha y hora de
-- inicio (en hora del complejo). Si varias reglas aplican, gana la más
-- específica: primero la de esa cancha, después la de ese día de la
-- semana, y por último la franja horaria más corta.
-- to_time = 00:00 significa "hasta la medianoche".
-- =====================================================================

alter table public.price_rules
  add column label text,
  add column updated_at timestamptz not null default now();

create trigger price_rules_updated_at before update on public.price_rules
  for each row execute function public.set_updated_at();

-- Precio para una cancha, día de la semana (0 = domingo) y hora local.
create or replace function private.price_for(p_court_id uuid, p_weekday smallint, p_time time)
returns bigint
language sql
stable
set search_path = ''
as $$
  select r.amount_cents
  from public.price_rules r
  where r.active
    and (r.court_id is null or r.court_id = p_court_id)
    and (r.weekday is null or r.weekday = p_weekday)
    and p_time >= r.from_time
    and (r.to_time = '00:00' or p_time < r.to_time)
  order by
    (r.court_id is not null) desc,
    (r.weekday is not null) desc,
    (case when r.to_time = '00:00' then interval '24 hours' else r.to_time - r.from_time end) asc,
    r.created_at desc
  limit 1;
$$;

grant execute on function private.price_for(uuid, smallint, time) to authenticated, service_role;

-- Precio de un turno que empieza en p_starts_at (se pasa a hora del complejo).
create or replace function public.quote_price(p_court_id uuid, p_starts_at timestamptz)
returns bigint
language sql
stable
set search_path = ''
as $$
  select private.price_for(
    p_court_id,
    extract(dow from p_starts_at at time zone s.time_zone)::smallint,
    (p_starts_at at time zone s.time_zone)::time
  )
  from public.club_settings s
  where s.id = 1;
$$;

-- Grilla de precios: cada turno del horario actual, por día y cancha activa.
-- La usa la pantalla de precios para mostrar qué se cobra y detectar huecos.
create or replace function public.price_matrix()
returns table (weekday smallint, court_id uuid, start_time time, amount_cents bigint)
language sql
stable
set search_path = ''
as $$
  with s as (
    select
      open_time,
      slot_minutes,
      (case when close_time <= open_time
            then 1440 - extract(epoch from open_time - close_time) / 60
            else extract(epoch from close_time - open_time) / 60 end)::int as window_minutes
    from public.club_settings where id = 1
  ),
  slots as (
    select (s.open_time + make_interval(mins => i * s.slot_minutes))::time as start_time
    from s, generate_series(0, s.window_minutes / s.slot_minutes - 1) i
  )
  select d::smallint, c.id, sl.start_time, private.price_for(c.id, d::smallint, sl.start_time)
  from generate_series(0, 6) d
  cross join public.courts c
  cross join slots sl
  where c.active
  order by c.sort_order, d, sl.start_time;
$$;

revoke execute on function public.quote_price(uuid, timestamptz), public.price_matrix() from public, anon;
grant execute on function public.quote_price(uuid, timestamptz), public.price_matrix() to authenticated, service_role;
