-- =====================================================================
-- Padel Manager · Paso 1 · Saldos y estadísticas
-- Vistas y funciones con security_invoker: respetan RLS del usuario.
-- Los días se cuentan en la zona horaria del complejo (club_settings).
-- =====================================================================

-- Saldo de cada reserva.
--   paid_cents: lo cobrado neto (las devoluciones restan).
--   balance_cents: lo que falta cobrar. En una cancelada el cliente ya no
--   debe nada: si es negativo, es plata a devolverle (seña no reintegrada).
create view public.booking_balances
with (security_invoker = true)
as
with totals as (
  select
    b.id,
    coalesce(sum(case when p.type = 'refund' then -p.amount_cents else p.amount_cents end), 0)::bigint as paid
  from public.bookings b
  left join public.payments p on p.booking_id = b.id
  where b.kind = 'reservation'
  group by b.id
)
select
  b.id as booking_id,
  b.customer_id,
  b.court_id,
  b.starts_at,
  b.ends_at,
  b.status,
  b.price_cents,
  t.paid as paid_cents,
  case when b.status = 'cancelled' then -t.paid else b.price_cents - t.paid end as balance_cents
from public.bookings b
join totals t on t.id = b.id;

-- Ocupación por día y cancha: minutos disponibles según el horario del
-- complejo, minutos bloqueados y minutos reservados (sin canceladas).
create or replace function public.occupancy_stats(p_from date, p_to date)
returns table (
  day date,
  court_id uuid,
  court_name text,
  available_minutes integer,
  blocked_minutes integer,
  booked_minutes integer
)
language sql
stable
set search_path = ''
as $$
  with settings as (
    select time_zone, open_time, close_time from public.club_settings where id = 1
  ),
  days as (
    select d::date as day
    from generate_series(p_from, least(p_to, p_from + 366), interval '1 day') d
  ),
  windows as (
    select
      days.day,
      (days.day + s.open_time) at time zone s.time_zone as w_start,
      ((case when s.close_time <= s.open_time then days.day + 1 else days.day end) + s.close_time)
        at time zone s.time_zone as w_end
    from days cross join settings s
  )
  select
    w.day,
    c.id,
    c.name,
    (extract(epoch from w.w_end - w.w_start) / 60)::integer,
    coalesce(sum(extract(epoch from least(b.ends_at, w.w_end) - greatest(b.starts_at, w.w_start)) / 60)
      filter (where b.kind = 'block'), 0)::integer,
    coalesce(sum(extract(epoch from least(b.ends_at, w.w_end) - greatest(b.starts_at, w.w_start)) / 60)
      filter (where b.kind = 'reservation'), 0)::integer
  from windows w
  cross join public.courts c
  left join public.bookings b
    on b.court_id = c.id
   and b.status <> 'cancelled'
   and b.starts_at < w.w_end
   and b.ends_at > w.w_start
  where c.active
  group by w.day, c.id, c.name, c.sort_order, w.w_start, w.w_end
  order by w.day, c.sort_order;
$$;

-- Ingresos por día y medio de pago (día local del complejo).
create or replace function public.revenue_stats(p_from date, p_to date)
returns table (
  day date,
  method public.payment_method,
  income_cents bigint,
  refunds_cents bigint
)
language sql
stable
set search_path = ''
as $$
  select
    (p.paid_at at time zone s.time_zone)::date as day,
    p.method,
    coalesce(sum(p.amount_cents) filter (where p.type <> 'refund'), 0)::bigint,
    coalesce(sum(p.amount_cents) filter (where p.type = 'refund'), 0)::bigint
  from public.payments p
  cross join (select time_zone from public.club_settings where id = 1) s
  where (p.paid_at at time zone s.time_zone)::date between p_from and p_to
  group by 1, 2
  order by 1, 2;
$$;

revoke all on public.booking_balances from anon;
revoke execute on function public.occupancy_stats(date, date), public.revenue_stats(date, date) from public, anon;
grant select on public.booking_balances to authenticated;
grant execute on function public.occupancy_stats(date, date), public.revenue_stats(date, date) to authenticated, service_role;
