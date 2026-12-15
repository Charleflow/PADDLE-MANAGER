-- =====================================================================
-- Padel Manager · Paso 1 · Operaciones de reservas
-- Cada operación es atómica: o se hace completa o no cambia nada.
-- Corren con los permisos del usuario (security invoker), así que RLS
-- sigue aplicando; además validan el rol para dar mensajes claros.
-- Los errores de negocio usan SQLSTATE P0001 y un código en HINT que la
-- app traduce (slot_taken, not_found, invalid_state, forbidden...).
-- =====================================================================

create or replace function private.require_role(variadic roles public.app_role[])
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.has_role(variadic roles) then
    raise exception 'No tenés permiso para esta operación'
      using errcode = '42501', hint = 'forbidden';
  end if;
end;
$$;

create or replace function private.log_event(
  p_action text,
  p_booking_id uuid default null,
  p_request_id uuid default null,
  p_payload jsonb default '{}'::jsonb
)
returns void
language sql
set search_path = ''
as $$
  insert into public.booking_events (action, booking_id, request_id, actor_id, payload)
  values (p_action, p_booking_id, p_request_id, auth.uid(), p_payload);
$$;

-- Inserta una reserva o bloqueo traduciendo el choque de horarios a un mensaje claro.
create or replace function private.insert_booking(p_booking public.bookings)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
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

grant execute on all functions in schema private to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Aprobar una solicitud: crea la reserva confirmada y cierra la solicitud.
-- ---------------------------------------------------------------------
create or replace function public.approve_request(
  p_request_id uuid,
  p_court_id uuid default null,
  p_price_cents bigint default null,
  p_notes text default null
)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_request public.booking_requests;
  v_court_id uuid;
  v_draft public.bookings;
  v_booking public.bookings;
begin
  perform private.require_role('owner', 'admin');

  select * into v_request from public.booking_requests where id = p_request_id for update;
  if not found then
    raise exception 'La solicitud no existe' using errcode = 'P0001', hint = 'not_found';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'La solicitud ya no está pendiente (estado: %)', v_request.status
      using errcode = 'P0001', hint = 'invalid_state';
  end if;

  v_court_id := coalesce(p_court_id, v_request.court_id);
  if v_court_id is null then
    raise exception 'Elegí una cancha para confirmar la solicitud'
      using errcode = 'P0001', hint = 'court_required';
  end if;

  v_draft.court_id := v_court_id;
  v_draft.kind := 'reservation';
  v_draft.customer_id := v_request.customer_id;
  v_draft.starts_at := v_request.starts_at;
  v_draft.ends_at := v_request.ends_at;
  v_draft.price_cents := p_price_cents;
  v_draft.notes := coalesce(p_notes, v_request.notes);
  v_draft.request_id := v_request.id;
  v_booking := private.insert_booking(v_draft);

  update public.booking_requests
     set status = 'approved', booking_id = v_booking.id, court_id = v_court_id,
         decided_at = now(), decided_by = auth.uid()
   where id = v_request.id;

  perform private.log_event('request_approved', v_booking.id, v_request.id,
    jsonb_build_object('court_id', v_court_id, 'price_cents', p_price_cents));
  return v_booking;
end;
$$;

-- ---------------------------------------------------------------------
-- Rechazar una solicitud.
-- ---------------------------------------------------------------------
create or replace function public.reject_request(p_request_id uuid, p_reason text default null)
returns public.booking_requests
language plpgsql
set search_path = ''
as $$
declare
  v_request public.booking_requests;
begin
  perform private.require_role('owner', 'admin');

  update public.booking_requests
     set status = 'rejected', rejection_reason = nullif(trim(p_reason), ''),
         decided_at = now(), decided_by = auth.uid()
   where id = p_request_id and status = 'pending'
  returning * into v_request;

  if not found then
    if exists (select 1 from public.booking_requests where id = p_request_id) then
      raise exception 'La solicitud ya no está pendiente' using errcode = 'P0001', hint = 'invalid_state';
    end if;
    raise exception 'La solicitud no existe' using errcode = 'P0001', hint = 'not_found';
  end if;

  perform private.log_event('request_rejected', null, v_request.id,
    jsonb_build_object('reason', v_request.rejection_reason));
  return v_request;
end;
$$;

-- ---------------------------------------------------------------------
-- Cargar una reserva a mano (sin solicitud previa).
-- ---------------------------------------------------------------------
create or replace function public.create_booking(
  p_court_id uuid,
  p_customer_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_price_cents bigint default null,
  p_notes text default null
)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_draft public.bookings;
  v_booking public.bookings;
begin
  perform private.require_role('owner', 'admin');

  v_draft.court_id := p_court_id;
  v_draft.kind := 'reservation';
  v_draft.customer_id := p_customer_id;
  v_draft.starts_at := p_starts_at;
  v_draft.ends_at := p_ends_at;
  v_draft.price_cents := p_price_cents;
  v_draft.notes := p_notes;
  v_booking := private.insert_booking(v_draft);

  perform private.log_event('booking_created', v_booking.id, null,
    jsonb_build_object('source', 'manual'));
  return v_booking;
end;
$$;

-- ---------------------------------------------------------------------
-- Bloquear un horario (mantenimiento, torneo, clases...).
-- ---------------------------------------------------------------------
create or replace function public.create_block(
  p_court_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_reason text default null
)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_draft public.bookings;
  v_booking public.bookings;
begin
  perform private.require_role('owner', 'admin');

  v_draft.court_id := p_court_id;
  v_draft.kind := 'block';
  v_draft.starts_at := p_starts_at;
  v_draft.ends_at := p_ends_at;
  v_draft.block_reason := nullif(trim(p_reason), '');
  v_booking := private.insert_booking(v_draft);

  perform private.log_event('block_created', v_booking.id, null,
    jsonb_build_object('reason', v_booking.block_reason));
  return v_booking;
end;
$$;

-- ---------------------------------------------------------------------
-- Cancelar una reserva o quitar un bloqueo. La fila queda como historial.
-- ---------------------------------------------------------------------
create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
  perform private.require_role('owner', 'admin');

  update public.bookings
     set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(),
         cancel_reason = nullif(trim(p_reason), '')
   where id = p_booking_id and status = 'confirmed'
  returning * into v_booking;

  if not found then
    if exists (select 1 from public.bookings where id = p_booking_id) then
      raise exception 'Solo se puede cancelar una reserva confirmada' using errcode = 'P0001', hint = 'invalid_state';
    end if;
    raise exception 'La reserva no existe' using errcode = 'P0001', hint = 'not_found';
  end if;

  perform private.log_event(
    case when v_booking.kind = 'block' then 'block_removed' else 'booking_cancelled' end,
    v_booking.id, null, jsonb_build_object('reason', v_booking.cancel_reason));
  return v_booking;
end;
$$;

-- ---------------------------------------------------------------------
-- Vencer solicitudes: las que ya empezaron o pasaron su plazo.
-- Pensada para una tarea programada; cualquier miembro del personal puede
-- ejecutarla porque solo afecta solicitudes que ya no se pueden aprobar.
-- ---------------------------------------------------------------------
create or replace function public.expire_requests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.role() <> 'service_role' and not private.is_staff() then
    raise exception 'No tenés permiso para esta operación' using errcode = '42501', hint = 'forbidden';
  end if;

  with expired as (
    update public.booking_requests
       set status = 'expired', decided_at = now()
     where status = 'pending'
       and (starts_at <= now() or expires_at <= now())
    returning id
  )
  select count(*) into v_count from expired;
  return v_count;
end;
$$;

revoke execute on function
  public.approve_request(uuid, uuid, bigint, text),
  public.reject_request(uuid, text),
  public.create_booking(uuid, uuid, timestamptz, timestamptz, bigint, text),
  public.create_block(uuid, timestamptz, timestamptz, text),
  public.cancel_booking(uuid, text),
  public.expire_requests()
  from public, anon;
grant execute on function
  public.approve_request(uuid, uuid, bigint, text),
  public.reject_request(uuid, text),
  public.create_booking(uuid, uuid, timestamptz, timestamptz, bigint, text),
  public.create_block(uuid, timestamptz, timestamptz, text),
  public.cancel_booking(uuid, text),
  public.expire_requests()
  to authenticated, service_role;
