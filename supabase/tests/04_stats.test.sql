-- Saldos y estadísticas.
begin;
select plan(5);

create temp table t as
select (select id from public.courts where name = 'Cancha 1') as c1,
       '10000000-0000-4000-a000-000000000001'::uuid as cust;

insert into public.bookings (id, court_id, customer_id, starts_at, ends_at, price_cents)
select '30000000-0000-4000-a000-000000000001', c1, cust,
       timestamptz '2030-03-05 22:00-03', timestamptz '2030-03-06 00:00-03', 3000000 from t;
insert into public.payments (booking_id, amount_cents, type, method, paid_at) values
  ('30000000-0000-4000-a000-000000000001', 1000000, 'deposit', 'transfer', timestamptz '2030-03-05 23:30-03');

select is(
  (select balance_cents from public.booking_balances where booking_id = '30000000-0000-4000-a000-000000000001'),
  2000000::bigint, 'seña de $ 10.000 sobre $ 30.000 deja $ 20.000 pendientes');

select is(
  (select booked_minutes from public.occupancy_stats('2030-03-05', '2030-03-05') where court_id = (select c1 from t)),
  120, 'el turno de 22 a 00 cuenta para el día en que empieza');

select is(
  (select available_minutes from public.occupancy_stats('2030-03-05', '2030-03-05') where court_id = (select c1 from t)),
  600, 'de 14:00 a 00:00 hay 600 minutos disponibles por cancha');

select is(
  (select income_cents from public.revenue_stats('2030-03-05', '2030-03-05')),
  1000000::bigint, 'un pago a las 23:30 de Jujuy cuenta en ese día, no en el siguiente (UTC)');

update public.bookings set status = 'cancelled', cancelled_at = now()
 where id = '30000000-0000-4000-a000-000000000001';

select is(
  (select balance_cents from public.booking_balances where booking_id = '30000000-0000-4000-a000-000000000001'),
  -1000000::bigint, 'en una cancelada con seña sin devolver, el saldo marca $ 10.000 a favor del cliente');

select * from finish();
rollback;
