-- Regla principal: no puede haber dos reservas vigentes superpuestas en la misma cancha.
begin;
select plan(9);

create temp table t as
select
  (select id from public.courts where name = 'Cancha 1') as c1,
  (select id from public.courts where name = 'Cancha 2') as c2,
  '10000000-0000-4000-a000-000000000001'::uuid as cust,
  timestamptz '2030-01-10 14:00-03' as base;

insert into public.bookings (court_id, customer_id, starts_at, ends_at)
select c1, cust, base + interval '2 hours', base + interval '4 hours' from t; -- 16 a 18

select throws_ok(
  $$ insert into public.bookings (court_id, customer_id, starts_at, ends_at)
     select c1, cust, base + interval '2 hours', base + interval '4 hours' from t $$,
  '23P01', null, 'mismo turno en la misma cancha se rechaza');

select throws_ok(
  $$ insert into public.bookings (court_id, customer_id, starts_at, ends_at)
     select c1, cust, base + interval '3 hours', base + interval '5 hours' from t $$,
  '23P01', null, 'turno que se pisa parcialmente se rechaza');

select throws_ok(
  $$ insert into public.bookings (court_id, customer_id, starts_at, ends_at)
     select c1, cust, base + interval '150 minutes', base + interval '210 minutes' from t $$,
  '23P01', null, 'turno contenido dentro de otro se rechaza');

select lives_ok(
  $$ insert into public.bookings (court_id, customer_id, starts_at, ends_at)
     select c1, cust, base + interval '4 hours', base + interval '6 hours' from t $$,
  'turno pegado (18 a 20) se permite');

select lives_ok(
  $$ insert into public.bookings (court_id, customer_id, starts_at, ends_at)
     select c2, cust, base + interval '2 hours', base + interval '4 hours' from t $$,
  'mismo horario en la otra cancha se permite');

select lives_ok(
  $$ insert into public.bookings (court_id, kind, starts_at, ends_at, block_reason)
     select c1, 'block', base, base + interval '2 hours', 'Torneo' from t $$,
  'bloqueo en horario libre se permite');

select throws_ok(
  $$ insert into public.bookings (court_id, customer_id, starts_at, ends_at)
     select c1, cust, base, base + interval '2 hours' from t $$,
  '23P01', null, 'no se puede reservar encima de un bloqueo');

update public.bookings set status = 'cancelled', cancelled_at = now()
 where court_id = (select c1 from t) and starts_at = (select base + interval '2 hours' from t);

select lives_ok(
  $$ insert into public.bookings (court_id, customer_id, starts_at, ends_at)
     select c1, cust, base + interval '2 hours', base + interval '4 hours' from t $$,
  'cancelar libera el horario para otra reserva');

select is(
  (select count(*)::int from public.bookings
    where court_id = (select c1 from t) and starts_at = (select base + interval '2 hours' from t)),
  2, 'la cancelada queda en el historial junto a la nueva');

select * from finish();
rollback;
