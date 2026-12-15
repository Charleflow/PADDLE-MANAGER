begin;
select plan(12);

-- Datos propios del test, lejos de los de ejemplo.
insert into public.customers (id, full_name, phone_e164) values
  ('20000000-0000-4000-a000-000000000001', 'Test Uno', '+5493880000001');
insert into public.bookings (id, court_id, kind, customer_id, starts_at, ends_at, price_cents) values
  ('30000000-0000-4000-a000-000000000001', (select id from public.courts where name = 'Cancha 1'), 'reservation',
   '20000000-0000-4000-a000-000000000001', '2030-05-01 18:00-03', '2030-05-01 20:00-03', 3000000),
  ('30000000-0000-4000-a000-000000000002', (select id from public.courts where name = 'Cancha 2'), 'reservation',
   '20000000-0000-4000-a000-000000000001', '2030-05-01 18:00-03', '2030-05-01 20:00-03', 3000000),
  ('30000000-0000-4000-a000-000000000003', (select id from public.courts where name = 'Cancha 1'), 'reservation',
   '20000000-0000-4000-a000-000000000001', now() - interval '3 hours', now() - interval '1 hour', 3000000);

set local role authenticated;

-- Recepción
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000003", "role": "authenticated"}';
select throws_ok(
  $$ select public.update_booking('30000000-0000-4000-a000-000000000001', (select id from public.courts where name = 'Cancha 1'),
       '2030-05-01 18:00-03', '2030-05-01 20:00-03', 1, null) $$,
  '42501', null, 'recepción no edita reservas');
select is(
  (select status::text from public.set_attendance('30000000-0000-4000-a000-000000000003', 'completed')),
  'completed', 'recepción marca que jugaron');
select is(
  (select status::text from public.set_attendance('30000000-0000-4000-a000-000000000003', 'no_show')),
  'no_show', 'y puede corregirlo');
select throws_ok(
  $$ select public.set_attendance('30000000-0000-4000-a000-000000000001', 'completed') $$,
  'P0001', 'La asistencia se marca cuando el turno ya empezó', 'no se marca asistencia a futuro');
select throws_ok(
  $$ select public.create_blocks(array[(select id from public.courts where name = 'Cancha 1')], '2030-05-02 14:00-03', '2030-05-02 16:00-03', 'x') $$,
  '42501', null, 'recepción no bloquea');

-- Administrador
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000002", "role": "authenticated"}';
select is(
  (select price_cents from public.update_booking('30000000-0000-4000-a000-000000000001',
     (select id from public.courts where name = 'Cancha 1'), '2030-05-01 20:00-03', '2030-05-01 22:00-03', 3500000, ' nota ')),
  3500000::bigint, 'admin mueve la reserva y cambia el precio');
select is(
  (select notes from public.bookings where id = '30000000-0000-4000-a000-000000000001'),
  'nota', 'la nota se guarda sin espacios');
select throws_ok(
  $$ select public.update_booking('30000000-0000-4000-a000-000000000002', (select id from public.courts where name = 'Cancha 1'),
       '2030-05-01 21:00-03', '2030-05-01 23:00-03', 3000000, null) $$,
  'P0001', 'Ese horario ya está ocupado en esa cancha', 'mover a un horario ocupado falla');
select is(
  (select count(*)::int from public.booking_events where booking_id = '30000000-0000-4000-a000-000000000001' and action = 'booking_updated'),
  1, 'el cambio queda en la auditoría');

select is(
  (select count(*)::int from public.create_blocks(
     array(select id from public.courts), '2030-05-03 14:00-03', '2030-05-03 18:00-03', 'Torneo')),
  2, 'bloquea todas las canchas juntas');
select throws_ok(
  $$ select public.create_blocks(array(select id from public.courts), '2030-05-01 18:00-03', '2030-05-01 20:00-03', 'x') $$,
  'P0001', 'Cancha 2 ya tiene reservas o bloqueos en ese horario', 'dice qué cancha está ocupada');
select is(
  (select count(*)::int from public.bookings where kind = 'block' and starts_at = '2030-05-01 18:00-03'),
  0, 'si una falla no se bloquea ninguna');

select * from finish();
rollback;
