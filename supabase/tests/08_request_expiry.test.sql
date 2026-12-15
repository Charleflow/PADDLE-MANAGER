begin;
select plan(3);
create temp table t as select '10000000-0000-4000-a000-000000000001'::uuid as cust;

insert into public.booking_requests (id, customer_id, starts_at, ends_at)
select '40000000-0000-4000-a000-000000000001', cust, '2030-06-01 18:00-03', '2030-06-01 20:00-03' from t;
select is((select expires_at from public.booking_requests where id = '40000000-0000-4000-a000-000000000001'),
  null, 'sin plazo configurado, la solicitud no vence sola');

update public.club_settings set request_expiry_hours = 12;
insert into public.booking_requests (id, customer_id, starts_at, ends_at)
select '40000000-0000-4000-a000-000000000002', cust, '2030-06-01 18:00-03', '2030-06-01 20:00-03' from t;
select is((select expires_at from public.booking_requests where id = '40000000-0000-4000-a000-000000000002'),
  now() + interval '12 hours', 'con plazo de 12 horas vence 12 horas después de cargada');

update public.booking_requests set expires_at = now() - interval '1 minute'
 where id = '40000000-0000-4000-a000-000000000002';
select public.expire_requests();
select is((select status::text from public.booking_requests where id = '40000000-0000-4000-a000-000000000002'),
  'expired', 'expire_requests() la marca como vencida');
select * from finish();
rollback;
