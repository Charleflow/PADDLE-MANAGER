-- Permisos por rol y Row Level Security.
begin;
select plan(13);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'todas las tablas públicas tienen RLS activado');

-- Sin sesión (anon): no ve nada
set local role anon;
select throws_ok($$ select * from public.bookings $$, '42501', null, 'anon no puede leer reservas');
select throws_ok($$ select * from public.customers $$, '42501', null, 'anon no puede leer clientes');
select throws_ok($$ select public.cancel_booking(gen_random_uuid()) $$, '42501', null,
  'anon no puede ejecutar operaciones');
reset role;

-- Usuario autenticado sin perfil de personal: no ve nada
set local role authenticated;
set local request.jwt.claims = '{"sub": "99999999-0000-4000-a000-000000000000", "role": "authenticated"}';
select is((select count(*)::int from public.bookings), 0, 'un usuario ajeno al personal no ve reservas');
select is((select count(*)::int from public.customers), 0, 'un usuario ajeno al personal no ve clientes');
reset role;

-- Recepción (staff)
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000003", "role": "authenticated"}';

select ok((select count(*) from public.bookings) > 0, 'recepción ve la agenda');

select lives_ok(
  $$ insert into public.customers (full_name, phone_e164) values ('Cliente Nuevo', '+5493884199999') $$,
  'recepción carga clientes');

select lives_ok(
  $$ insert into public.payments (booking_id, amount_cents, type, method, recorded_by)
     select booking_id, 500000, 'balance', 'cash', '00000000-0000-4000-a000-000000000003'
       from public.booking_balances where status = 'confirmed' limit 1 $$,
  'recepción registra pagos');

select throws_ok(
  $$ select public.cancel_booking((select id from public.bookings where status = 'confirmed' limit 1)) $$,
  '42501', 'No tenés permiso para esta operación', 'recepción no puede cancelar reservas');

select throws_ok(
  $$ delete from public.bookings $$, '42501', null, 'nadie puede borrar reservas desde la app');

select is_empty(
  $$ update public.club_settings set slot_minutes = 90 returning id $$,
  'recepción no puede cambiar la configuración');

select is_empty(
  $$ update public.profiles set role = 'owner' where id = '00000000-0000-4000-a000-000000000003' returning id $$,
  'recepción no puede subirse de rol');

select * from finish();
rollback;
