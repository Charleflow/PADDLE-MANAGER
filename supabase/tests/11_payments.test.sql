begin;
select plan(13);

insert into public.customers (id, full_name, phone_e164) values
  ('20000000-0000-4000-a000-000000000001', 'Test Uno', '+5493880000001');
insert into public.bookings (id, court_id, kind, customer_id, starts_at, ends_at, price_cents) values
  ('30000000-0000-4000-a000-000000000001', (select id from public.courts where name = 'Cancha 1'), 'reservation',
   '20000000-0000-4000-a000-000000000001', '2030-05-01 18:00-03', '2030-05-01 20:00-03', 3000000),
  ('30000000-0000-4000-a000-000000000002', (select id from public.courts where name = 'Cancha 2'), 'reservation',
   '20000000-0000-4000-a000-000000000001', '2030-05-01 18:00-03', '2030-05-01 20:00-03', 3000000);

set local role authenticated;
-- Recepción cobra
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000003", "role": "authenticated"}';

select is((select amount_cents from public.record_payment('30000000-0000-4000-a000-000000000001', 1000000, 'deposit', 'transfer')),
  1000000::bigint, 'recepción registra una seña');
select is((select recorded_by from public.payments where booking_id = '30000000-0000-4000-a000-000000000001'),
  '00000000-0000-4000-a000-000000000003'::uuid, 'queda quién la cobró');
select throws_ok(
  $$ select public.record_payment('30000000-0000-4000-a000-000000000001', 2500000, 'balance', 'cash') $$,
  'P0001', 'El pago supera el saldo de la reserva ($ 20.000)', 'no se cobra de más');
select lives_ok(
  $$ select public.record_payment('30000000-0000-4000-a000-000000000001', 2000000, 'balance', 'cash') $$,
  'cobra el saldo exacto');
select is((select balance_cents from public.booking_balances where booking_id = '30000000-0000-4000-a000-000000000001'),
  0::bigint, 'queda pagada');
select throws_ok(
  $$ select public.record_payment('30000000-0000-4000-a000-000000000001', 3000001, 'refund', 'cash') $$,
  'P0001', null, 'no se devuelve más de lo cobrado');
select is((select count(*)::int from public.booking_events
            where booking_id = '30000000-0000-4000-a000-000000000001' and action = 'payment_recorded'),
  2, 'cada cobro queda en la auditoría');
select throws_ok(
  $$ select public.void_payment((select id from public.payments where booking_id = '30000000-0000-4000-a000-000000000001' and type = 'balance'), 'x') $$,
  '42501', null, 'recepción no anula pagos');

-- Dueño
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000001", "role": "authenticated"}';
select lives_ok(
  $$ select public.void_payment((select id from public.payments where booking_id = '30000000-0000-4000-a000-000000000001' and type = 'balance'), 'Cargado dos veces') $$,
  'el dueño anula un pago');
select is((select balance_cents from public.booking_balances where booking_id = '30000000-0000-4000-a000-000000000001'),
  2000000::bigint, 'el pago anulado no cuenta en el saldo');

-- Cancelada con seña: devolver o retener
select public.record_payment('30000000-0000-4000-a000-000000000002', 1000000, 'deposit', 'cash');
select public.cancel_booking('30000000-0000-4000-a000-000000000002', 'no vienen');
select throws_ok(
  $$ select public.record_payment('30000000-0000-4000-a000-000000000002', 1000, 'balance', 'cash') $$,
  'P0001', 'La reserva está cancelada: no se le cobra', 'a una cancelada no se le cobra');
select is((select balance_cents from public.booking_balances where booking_id = '30000000-0000-4000-a000-000000000002'),
  -1000000::bigint, 'la seña figura a devolver');
select public.set_deposit_retained('30000000-0000-4000-a000-000000000002', true);
select is((select balance_cents from public.booking_balances where booking_id = '30000000-0000-4000-a000-000000000002'),
  0::bigint, 'si el complejo retiene la seña, no hay nada que devolver');

select * from finish();
rollback;
