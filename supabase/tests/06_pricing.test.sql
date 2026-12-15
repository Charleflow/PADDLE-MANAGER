-- Precio de un turno según reglas.
begin;
select plan(9);

delete from public.price_rules;

create temp table t as
select (select id from public.courts where name = 'Cancha 1') as c1,
       (select id from public.courts where name = 'Cancha 2') as c2;

select is(public.quote_price((select c1 from t), '2030-01-08 14:00-03'), null::bigint,
  'sin reglas no hay precio');

insert into public.price_rules (from_time, to_time, amount_cents) values
  ('14:00', '18:00', 2400000),
  ('18:00', '00:00', 3000000);
-- Fin de semana (sábado = 6) más caro a la noche
insert into public.price_rules (weekday, from_time, to_time, amount_cents) values (6, '18:00', '00:00', 3500000);
-- Cancha 2 con precio especial a la tarde
insert into public.price_rules (court_id, from_time, to_time, amount_cents)
select c2, '14:00', '18:00', 2000000 from t;

-- 2030-01-08 es martes; 2030-01-12 es sábado
select is(public.quote_price((select c1 from t), '2030-01-08 14:00-03'), 2400000::bigint, 'tarde general');
select is(public.quote_price((select c1 from t), '2030-01-08 18:00-03'), 3000000::bigint, 'el borde 18:00 ya es noche');
select is(public.quote_price((select c1 from t), '2030-01-08 22:00-03'), 3000000::bigint, 'hasta medianoche (00:00)');
select is(public.quote_price((select c1 from t), '2030-01-12 20:00-03'), 3500000::bigint, 'regla del sábado gana a la general');
select is(public.quote_price((select c2 from t), '2030-01-08 16:00-03'), 2000000::bigint, 'regla de la cancha gana a la general');

select is((select count(*)::int from public.price_matrix()), 70,
  '5 turnos x 7 días x 2 canchas = 70 casilleros');
select is((select amount_cents from public.price_matrix()
            where court_id = (select c2 from t) and weekday = 6 and start_time = '22:00'),
  3500000::bigint, 'la grilla usa la misma regla que quote_price');

update public.price_rules set active = false where amount_cents = 3500000;
select is(public.quote_price((select c1 from t), '2030-01-12 20:00-03'), 3000000::bigint, 'una regla desactivada no cuenta');

select * from finish();
rollback;
