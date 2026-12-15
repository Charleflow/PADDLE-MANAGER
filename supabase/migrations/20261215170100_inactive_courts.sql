-- =====================================================================
-- Padel Manager · Paso 3 · Una cancha fuera de servicio no acepta
-- reservas ni bloqueos nuevos. Lo ya cargado queda como estaba.
-- =====================================================================

create or replace function private.insert_booking(p_booking public.bookings)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
  if not exists (select 1 from public.courts where id = p_booking.court_id and active) then
    raise exception 'La cancha no existe o está fuera de servicio'
      using errcode = 'P0001', hint = 'court_inactive';
  end if;

  insert into public.bookings (
    court_id, kind, customer_id, starts_at, ends_at, price_cents, notes, block_reason, request_id
  ) values (
    p_booking.court_id, p_booking.kind, p_booking.customer_id, p_booking.starts_at,
    p_booking.ends_at, p_booking.price_cents, p_booking.notes, p_booking.block_reason,
    p_booking.request_id
  )
  returning * into v_booking;
  return v_booking;
exception
  when exclusion_violation then
    raise exception 'Ese horario ya está ocupado en esa cancha'
      using errcode = 'P0001', hint = 'slot_taken';
end;
$$;

-- =====================================================================
-- Vencimiento de solicitudes: si en Configuración > Horarios se define
-- un plazo, cada solicitud nueva vence a las N horas de cargada.
-- =====================================================================
create or replace function private.set_request_expiry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hours integer;
begin
  if new.expires_at is null then
    select request_expiry_hours into v_hours from public.club_settings where id = 1;
    if v_hours is not null then
      new.expires_at := now() + make_interval(hours => v_hours);
    end if;
  end if;
  return new;
end;
$$;

create trigger booking_requests_default_expiry
  before insert on public.booking_requests
  for each row execute function private.set_request_expiry();
