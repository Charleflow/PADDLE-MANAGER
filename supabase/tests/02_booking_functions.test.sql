-- Operaciones de reserva ejecutadas como administrador (con RLS activo).
begin;
select plan(14);

create temp table t as
select
  (select id from public.courts where name = 'Cancha 1') as c1,
  (select id from public.courts where name = 'Cancha 2') as c2,
  timestamptz '2030-02-01 18:00-03' as s,
  timestamptz '2030-02-01 20:00-03' as e;
grant select on t to authenticated;

insert into public.booking_requests (id, customer_id, court_id, starts_at, ends_at)
select '20000000-0000-4000-a000-000000000001'::uuid, '10000000-0000-4000-a000-000000000001'::uuid, c1, s, e from t
union all
select '20000000-0000-4000-a000-000000000002'::uuid, '10000000-0000-4000-a000-000000000002'::uuid, c1, s, e from t
union all
select '20000000-0000-4000-a000-000000000003'::uuid, '10000000-0000-4000-a000-000000000003'::uuid, null, s, e from t;

-- Como administrador
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000002", "role": "authenticated"}';

select lives_ok(
  $$ select public.approve_request('20000000-0000-4000-a000-000000000001', null, 3000000) $$,
  'aprobar una solicitud libre funciona');

select is(
  (select status::text from public.booking_requests where id = '20000000-0000-4000-a000-000000000001'),
  'approved', 'la solicitud queda aprobada');

select is(
  (select count(*)::int from public.bookings b join public.booking_requests r on r.booking_id = b.id
    where r.id = '20000000-0000-4000-a000-000000000001' and b.status = 'confirmed'),
  1, 'se creó la reserva confirmada vinculada');

select throws_ok(
  $$ select public.approve_request('20000000-0000-4000-a000-000000000002') $$,
  'P0001', 'Ese horario ya está ocupado en esa cancha',
  'aprobar otra solicitud para el mismo turno y cancha falla con mensaje claro');

select is(
  (select status::text from public.booking_requests where id = '20000000-0000-4000-a000-000000000002'),
  'pending', 'la solicitud que falló sigue pendiente');

select throws_ok(
  $$ select public.approve_request('20000000-0000-4000-a000-000000000003') $$,
  'P0001', 'Elegí una cancha para confirmar la solicitud',
  'una solicitud sin cancha pide elegir una');

select lives_ok(
  $$ select public.approve_request('20000000-0000-4000-a000-000000000003', (select c2 from t)) $$,
  'la misma franja se puede aprobar en la otra cancha');

select throws_ok(
  $$ select public.approve_request('20000000-0000-4000-a000-000000000001') $$,
  'P0001', 'La solicitud ya no está pendiente (estado: approved)',
  'no se puede aprobar dos veces');

select lives_ok(
  $$ select public.reject_request('20000000-0000-4000-a000-000000000002', 'Horario ocupado') $$,
  'rechazar una solicitud funciona');

select lives_ok(
  $$ select public.cancel_booking(
       (select booking_id from public.booking_requests where id = '20000000-0000-4000-a000-000000000001'),
       'Lluvia') $$,
  'cancelar una reserva funciona');

select throws_ok(
  $$ select public.cancel_booking(
       (select booking_id from public.booking_requests where id = '20000000-0000-4000-a000-000000000001')) $$,
  'P0001', 'Solo se puede cancelar una reserva confirmada',
  'no se puede cancelar dos veces');

select lives_ok(
  $$ select public.create_block((select c1 from t), (select s from t), (select e from t), 'Clase') $$,
  'el horario cancelado se puede bloquear');

select throws_ok(
  $$ select public.create_booking((select c1 from t), '10000000-0000-4000-a000-000000000004',
                                  (select s from t), (select e from t)) $$,
  'P0001', 'Ese horario ya está ocupado en esa cancha',
  'no se puede cargar una reserva encima del bloqueo');

select is(
  (select array_agg(action order by id) from public.booking_events
    where actor_id = '00000000-0000-4000-a000-000000000002'),
  array['request_approved', 'request_approved', 'request_rejected', 'booking_cancelled', 'block_created'],
  'cada operación queda auditada con el usuario que la hizo');

select * from finish();
rollback;
