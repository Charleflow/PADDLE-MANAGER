-- =====================================================================
-- Datos de prueba SOLO para la base local (`npm run db:reset`).
-- Nunca se cargan en producción.
--
-- Usuarios locales (contraseña para los tres: padel-local-123):
--   dueno@padel.local      → dueño (owner)
--   admin@padel.local      → administrador (admin)
--   recepcion@padel.local  → recepción (staff)
--
-- Las fechas son relativas a "hoy" en Jujuy, así la agenda siempre
-- muestra datos al abrirla.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Usuarios
-- ---------------------------------------------------------------------
do $$
declare
  v_users constant jsonb := '[
    {"id": "00000000-0000-4000-a000-000000000001", "email": "dueno@padel.local",     "name": "Dueño Local"},
    {"id": "00000000-0000-4000-a000-000000000002", "email": "admin@padel.local",     "name": "Admin Local"},
    {"id": "00000000-0000-4000-a000-000000000003", "email": "recepcion@padel.local", "name": "Recepción Local"}
  ]';
  v_user jsonb;
begin
  -- En orden: el primero queda como dueño por el trigger handle_new_user.
  for v_user in select * from jsonb_array_elements(v_users) loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', (v_user ->> 'id')::uuid, 'authenticated', 'authenticated',
      v_user ->> 'email', extensions.crypt('padel-local-123', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', jsonb_build_object('full_name', v_user ->> 'name'),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), (v_user ->> 'id')::uuid, v_user ->> 'id',
      jsonb_build_object('sub', v_user ->> 'id', 'email', v_user ->> 'email', 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end;
$$;

update public.profiles set role = 'admin' where id = '00000000-0000-4000-a000-000000000002';

-- ---------------------------------------------------------------------
-- Precios de ejemplo (valores inventados para probar; los reales se cargan en Configuración > Precios)
-- ---------------------------------------------------------------------
insert into public.price_rules (weekday, from_time, to_time, amount_cents) values
  (null, '14:00', '18:00', 2400000),  -- $ 24.000 tarde
  (null, '18:00', '00:00', 3000000);  -- $ 30.000 noche

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
insert into public.customers (id, full_name, phone_e164, notes) values
  ('10000000-0000-4000-a000-000000000001', 'Martina Quispe',   '+5493884100001', 'Juega los martes'),
  ('10000000-0000-4000-a000-000000000002', 'Lucas Vilte',      '+5493884100002', null),
  ('10000000-0000-4000-a000-000000000003', 'Sofía Cruz',       '+5493884100003', null),
  ('10000000-0000-4000-a000-000000000004', 'Joaquín Tolaba',   '+5493884100004', 'Pide factura'),
  ('10000000-0000-4000-a000-000000000005', 'Valentina Mamaní', '+5493884100005', null),
  ('10000000-0000-4000-a000-000000000006', 'Nicolás Gutiérrez', null,            'Sin WhatsApp, avisar por llamada');

-- ---------------------------------------------------------------------
-- Reservas, bloqueos y solicitudes alrededor de hoy
-- ---------------------------------------------------------------------
do $$
declare
  tz constant text := 'America/Argentina/Jujuy';
  today constant date := (now() at time zone tz)::date;
  c1 uuid := (select id from public.courts where name = 'Cancha 1');
  c2 uuid := (select id from public.courts where name = 'Cancha 2');
  b_today_1 uuid;
  b_today_2 uuid;
  b_yesterday uuid;
  b_cancelled uuid;
  r_approved uuid;
begin
  -- Hoy, Cancha 1: 18 a 20 (Martina) y 20 a 22 (Lucas)
  insert into public.bookings (court_id, customer_id, starts_at, ends_at, price_cents, notes)
  values (c1, '10000000-0000-4000-a000-000000000001',
          (today + time '18:00') at time zone tz, (today + time '20:00') at time zone tz, 3000000, null)
  returning id into b_today_1;

  insert into public.bookings (court_id, customer_id, starts_at, ends_at, price_cents)
  values (c1, '10000000-0000-4000-a000-000000000002',
          (today + time '20:00') at time zone tz, (today + time '22:00') at time zone tz, 3000000)
  returning id into b_today_2;

  -- Hoy, Cancha 2: 22 a 00 (Sofía)
  insert into public.bookings (court_id, customer_id, starts_at, ends_at, price_cents)
  values (c2, '10000000-0000-4000-a000-000000000003',
          (today + time '22:00') at time zone tz, (today + 1 + time '00:00') at time zone tz, 3000000);

  -- Hoy, Cancha 2: bloqueo de 14 a 16 por mantenimiento
  insert into public.bookings (court_id, kind, starts_at, ends_at, block_reason)
  values (c2, 'block', (today + time '14:00') at time zone tz, (today + time '16:00') at time zone tz,
          'Mantenimiento de la red');

  -- Ayer, Cancha 1: jugada y pagada
  insert into public.bookings (court_id, customer_id, starts_at, ends_at, price_cents, status)
  values (c1, '10000000-0000-4000-a000-000000000004',
          (today - 1 + time '20:00') at time zone tz, (today - 1 + time '22:00') at time zone tz, 3000000, 'completed')
  returning id into b_yesterday;

  -- Mañana, Cancha 2: cancelada (queda en el historial y libera el horario)
  insert into public.bookings (court_id, customer_id, starts_at, ends_at, price_cents,
                               status, cancelled_at, cancel_reason)
  values (c2, '10000000-0000-4000-a000-000000000005',
          (today + 1 + time '18:00') at time zone tz, (today + 1 + time '20:00') at time zone tz, 3000000,
          'cancelled', now(), 'El cliente avisó que no viene')
  returning id into b_cancelled;

  -- Solicitud ya aprobada para la reserva de Martina
  insert into public.booking_requests (customer_id, court_id, starts_at, ends_at, status, source,
                                       booking_id, decided_at)
  values ('10000000-0000-4000-a000-000000000001', c1,
          (today + time '18:00') at time zone tz, (today + time '20:00') at time zone tz,
          'approved', 'whatsapp', b_today_1, now())
  returning id into r_approved;
  update public.bookings set request_id = r_approved where id = b_today_1;

  -- Solicitudes pendientes
  insert into public.booking_requests (customer_id, court_id, starts_at, ends_at, source, notes) values
    -- libre: se puede aprobar
    ('10000000-0000-4000-a000-000000000005', null,
     (today + 1 + time '20:00') at time zone tz, (today + 1 + time '22:00') at time zone tz,
     'whatsapp', 'Cualquier cancha'),
    -- choca con la reserva de Lucas en Cancha 1: al aprobarla en Cancha 1 debe fallar
    ('10000000-0000-4000-a000-000000000004', c1,
     (today + time '20:00') at time zone tz, (today + time '22:00') at time zone tz,
     'phone', null),
    -- mismo horario pedido por dos clientes: solo una se podrá aprobar en la misma cancha
    ('10000000-0000-4000-a000-000000000002', c2,
     (today + 2 + time '18:00') at time zone tz, (today + 2 + time '20:00') at time zone tz,
     'whatsapp', null),
    ('10000000-0000-4000-a000-000000000003', c2,
     (today + 2 + time '18:00') at time zone tz, (today + 2 + time '20:00') at time zone tz,
     'whatsapp', null);

  -- Pagos: seña de Martina, pago total de ayer, seña y devolución de la cancelada
  insert into public.payments (booking_id, amount_cents, type, method, paid_at) values
    (b_today_1,   1000000, 'deposit', 'transfer',     now() - interval '1 day'),
    (b_yesterday, 3000000, 'balance', 'cash',         (today - 1 + time '22:05') at time zone tz),
    (b_cancelled, 1000000, 'deposit', 'mercado_pago', now() - interval '2 days'),
    (b_cancelled, 1000000, 'refund',  'mercado_pago', now());
end;
$$;
