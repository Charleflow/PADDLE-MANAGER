begin;
select plan(1);
update public.courts set active = false where name = 'Cancha 2';
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000002", "role": "authenticated"}';
select throws_ok(
  $$ select public.create_block((select id from public.courts where name = 'Cancha 2'),
                                '2030-05-01 14:00-03', '2030-05-01 16:00-03', 'x') $$,
  'P0001', 'La cancha no existe o está fuera de servicio',
  'no se puede reservar ni bloquear una cancha fuera de servicio');
select * from finish();
rollback;
