-- =====================================================================
-- Padel Manager · Paso 8 · Pagos
-- Registrar cobros y devoluciones con controles, anular pagos cargados
-- por error (sin borrarlos) y decidir qué pasa con la seña de una
-- reserva cancelada.
-- =====================================================================

-- Un pago anulado queda guardado pero no cuenta en saldos ni en caja.
alter table public.payments
  add column voided_at timestamptz,
  add column voided_by uuid references public.profiles (id) on delete set null,
  add column void_reason text;

-- En una reserva cancelada, el complejo puede quedarse con la seña:
-- entonces no hay nada que devolver.
alter table public.bookings add column deposit_retained boolean not null default false;

create or replace view public.booking_balances
with (security_invoker = true)
as
with totals as (
  select
    b.id,
    coalesce(sum(case when p.type = 'refund' then -p.amount_cents else p.amount_cents end), 0)::bigint as paid
  from public.bookings b
  left join public.payments p on p.booking_id = b.id and p.voided_at is null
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
  case
    when b.status = 'cancelled' then case when b.deposit_retained then 0 else -t.paid end
    else b.price_cents - t.paid
  end as balance_cents
from public.bookings b
join totals t on t.id = b.id;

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
  where p.voided_at is null
    and (p.paid_at at time zone s.time_zone)::date between p_from and p_to
  group by 1, 2
  order by 1, 2;
$$;

-- Pesos con separador de miles argentino para los mensajes: 20000,00 → "20.000".
create or replace function private.format_pesos(p_cents bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(to_char(p_cents / 100, 'FM999,999,999,990'), ',', '.');
$$;

-- ---------------------------------------------------------------------
-- Registrar un pago. Todo el personal cobra.
--   seña o saldo: la reserva no puede estar cancelada ni cobrarse de más.
--   devolución: hasta lo cobrado.
-- Es security definer para poder bloquear la fila de la reserva (recepción
-- no edita reservas); los permisos se controlan con require_role.
-- ---------------------------------------------------------------------
create or replace function public.record_payment(
  p_booking_id uuid,
  p_amount_cents bigint,
  p_type public.payment_type,
  p_method public.payment_method,
  p_notes text default null
)
returns public.payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_paid bigint;
  v_payment public.payments;
begin
  perform private.require_role('owner', 'admin', 'staff');

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or v_booking.kind <> 'reservation' then
    raise exception 'La reserva no existe' using errcode = 'P0001', hint = 'not_found';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'El monto tiene que ser mayor a cero' using errcode = 'P0001', hint = 'invalid_amount';
  end if;

  select paid_cents into v_paid from public.booking_balances where booking_id = p_booking_id;

  if p_type = 'refund' then
    if p_amount_cents > v_paid then
      raise exception 'No se puede devolver más de lo cobrado ($ %)', private.format_pesos(v_paid)
        using errcode = 'P0001', hint = 'invalid_amount';
    end if;
  else
    if v_booking.status = 'cancelled' then
      raise exception 'La reserva está cancelada: no se le cobra' using errcode = 'P0001', hint = 'invalid_state';
    end if;
    if v_booking.price_cents is not null and v_paid + p_amount_cents > v_booking.price_cents then
      raise exception 'El pago supera el saldo de la reserva ($ %)', private.format_pesos(v_booking.price_cents - v_paid)
        using errcode = 'P0001', hint = 'invalid_amount';
    end if;
  end if;

  insert into public.payments (booking_id, amount_cents, type, method, notes, recorded_by)
  values (p_booking_id, p_amount_cents, p_type, p_method, nullif(trim(p_notes), ''), auth.uid())
  returning * into v_payment;

  perform private.log_event('payment_recorded', p_booking_id, null, jsonb_build_object(
    'payment_id', v_payment.id, 'type', p_type, 'method', p_method, 'amount_cents', p_amount_cents));
  return v_payment;
end;
$$;

-- ---------------------------------------------------------------------
-- Anular un pago cargado por error. Solo el dueño. Queda en el historial.
-- ---------------------------------------------------------------------
create or replace function public.void_payment(p_payment_id uuid, p_reason text default null)
returns public.payments
language plpgsql
set search_path = ''
as $$
declare
  v_payment public.payments;
begin
  perform private.require_role('owner');

  update public.payments
     set voided_at = now(), voided_by = auth.uid(), void_reason = nullif(trim(p_reason), '')
   where id = p_payment_id and voided_at is null
  returning * into v_payment;
  if not found then
    raise exception 'El pago no existe o ya está anulado' using errcode = 'P0001', hint = 'not_found';
  end if;

  perform private.log_event('payment_voided', v_payment.booking_id, null, jsonb_build_object(
    'payment_id', v_payment.id, 'amount_cents', v_payment.amount_cents, 'reason', v_payment.void_reason));
  return v_payment;
end;
$$;

-- ---------------------------------------------------------------------
-- Seña de una cancelada: el complejo se la queda (o lo revierte).
-- ---------------------------------------------------------------------
create or replace function public.set_deposit_retained(p_booking_id uuid, p_retained boolean)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
  perform private.require_role('owner', 'admin');

  update public.bookings set deposit_retained = p_retained
   where id = p_booking_id and kind = 'reservation' and status = 'cancelled'
  returning * into v_booking;
  if not found then
    raise exception 'Solo se aplica a reservas canceladas' using errcode = 'P0001', hint = 'invalid_state';
  end if;

  perform private.log_event(case when p_retained then 'deposit_retained' else 'deposit_released' end,
    p_booking_id, null, '{}'::jsonb);
  return v_booking;
end;
$$;

revoke execute on function
  public.record_payment(uuid, bigint, public.payment_type, public.payment_method, text),
  public.void_payment(uuid, text),
  public.set_deposit_retained(uuid, boolean)
  from public, anon;
grant execute on function
  public.record_payment(uuid, bigint, public.payment_type, public.payment_method, text),
  public.void_payment(uuid, text),
  public.set_deposit_retained(uuid, boolean)
  to authenticated, service_role;
