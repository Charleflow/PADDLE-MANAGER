-- =====================================================================
-- Padel Manager · Paso 7 · Gestión de reservas
-- Editar o mover una reserva, marcar asistencia y bloquear varias canchas.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Editar una reserva confirmada: cancha, horario, precio y nota.
-- Moverla respeta la regla de no superposición.
-- ---------------------------------------------------------------------
create or replace function public.update_booking(
  p_booking_id uuid,
  p_court_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_price_cents bigint,
  p_notes text
)
returns public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_old public.bookings;
  v_new public.bookings;
begin
  perform private.require_role('owner', 'admin');

  select * into v_old from public.bookings where id = p_booking_id for update;
  if not found or v_old.kind <> 'reservation' then
    raise exception 'La reserva no existe' using errcode = 'P0001', hint = 'not_found';
  end if;
  if v_old.status <> 'confirmed' then
    raise exception 'Solo se puede modificar una reserva confirmada' using errcode = 'P0001', hint = 'invalid_state';
  end if;
  if (p_court_id, p_starts_at, p_ends_at) is distinct from (v_old.court_id, v_old.starts_at, v_old.ends_at)
     and not exists (select 1 from public.courts where id = p_court_id and active) then
    raise exception 'La cancha no existe o está fuera de servicio' using errcode = 'P0001', hint = 'court_inactive';
  end if;
  if p_price_cents is not null and p_price_cents < 0 then
    raise exception 'El precio no puede ser negativo' using errcode = 'P0001', hint = 'invalid_state';
  end if;

  begin
    update public.bookings
       set court_id = p_court_id, starts_at = p_starts_at, ends_at = p_ends_at,
           price_cents = p_price_cents, notes = nullif(trim(p_notes), '')
     where id = p_booking_id
    returning * into v_new;
  exception
    when exclusion_violation then
      raise exception 'Ese horario ya está ocupado en esa cancha' using errcode = 'P0001', hint = 'slot_taken';
  end;

  perform private.log_event('booking_updated', v_new.id, null, jsonb_build_object(
    'before', jsonb_build_object('court_id', v_old.court_id, 'starts_at', v_old.starts_at,
                                 'price_cents', v_old.price_cents),
    'after', jsonb_build_object('court_id', v_new.court_id, 'starts_at', v_new.starts_at,
                                'price_cents', v_new.price_cents)));
  return v_new;
end;
$$;

-- ---------------------------------------------------------------------
-- Asistencia: después de empezar el turno, recepción marca si jugaron o
-- no vinieron (y puede corregirlo). Es security definer porque recepción
-- no edita reservas en general: solo este dato.
-- ---------------------------------------------------------------------
create or replace function public.set_attendance(p_booking_id uuid, p_status public.booking_status)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings;
begin
  perform private.require_role('owner', 'admin', 'staff');

  if p_status not in ('confirmed', 'completed', 'no_show') then
    raise exception 'Estado inválido' using errcode = 'P0001', hint = 'invalid_state';
  end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or v_booking.kind <> 'reservation' then
    raise exception 'La reserva no existe' using errcode = 'P0001', hint = 'not_found';
  end if;
  if v_booking.status = 'cancelled' then
    raise exception 'La reserva está cancelada' using errcode = 'P0001', hint = 'invalid_state';
  end if;
  if v_booking.starts_at > now() then
    raise exception 'La asistencia se marca cuando el turno ya empezó' using errcode = 'P0001', hint = 'invalid_state';
  end if;

  update public.bookings set status = p_status where id = p_booking_id returning * into v_booking;
  perform private.log_event('attendance_set', v_booking.id, null, jsonb_build_object('status', p_status));
  return v_booking;
end;
$$;

-- ---------------------------------------------------------------------
-- Bloquear el mismo horario en varias canchas (torneo, mantenimiento).
-- Todo o nada: si una cancha está ocupada no se bloquea ninguna.
-- ---------------------------------------------------------------------
create or replace function public.create_blocks(
  p_court_ids uuid[],
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_reason text default null
)
returns setof public.bookings
language plpgsql
set search_path = ''
as $$
declare
  v_court record;
  v_draft public.bookings;
  v_booking public.bookings;
  v_hint text;
begin
  perform private.require_role('owner', 'admin');
  if coalesce(cardinality(p_court_ids), 0) = 0 then
    raise exception 'Elegí al menos una cancha' using errcode = 'P0001', hint = 'court_required';
  end if;

  for v_court in
    select c.id, c.name from public.courts c where c.id = any (p_court_ids) order by c.sort_order, c.name
  loop
    v_draft := null;
    v_draft.court_id := v_court.id;
    v_draft.kind := 'block';
    v_draft.starts_at := p_starts_at;
    v_draft.ends_at := p_ends_at;
    v_draft.block_reason := nullif(trim(p_reason), '');
    begin
      v_booking := private.insert_booking(v_draft);
    exception
      when others then
        get stacked diagnostics v_hint = pg_exception_hint;
        if v_hint = 'slot_taken' then
          raise exception '% ya tiene reservas o bloqueos en ese horario', v_court.name
            using errcode = 'P0001', hint = 'slot_taken';
        end if;
        raise;
    end;
    perform private.log_event('block_created', v_booking.id, null,
      jsonb_build_object('reason', v_booking.block_reason));
    return next v_booking;
  end loop;
end;
$$;

revoke execute on function
  public.update_booking(uuid, uuid, timestamptz, timestamptz, bigint, text),
  public.set_attendance(uuid, public.booking_status),
  public.create_blocks(uuid[], timestamptz, timestamptz, text)
  from public, anon;
grant execute on function
  public.update_booking(uuid, uuid, timestamptz, timestamptz, bigint, text),
  public.set_attendance(uuid, public.booking_status),
  public.create_blocks(uuid[], timestamptz, timestamptz, text)
  to authenticated, service_role;
