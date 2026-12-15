-- Gestión de usuarios por el dueño.
begin;
select plan(4);

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000001", "role": "authenticated"}';

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-4000-a000-000000000001' $$,
  'P0001', 'Tiene que quedar al menos un dueño activo',
  'el único dueño no puede bajarse el rol');

select throws_ok(
  $$ update public.profiles set active = false where id = '00000000-0000-4000-a000-000000000001' $$,
  'P0001', 'Tiene que quedar al menos un dueño activo',
  'el único dueño no puede desactivarse');

select lives_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-4000-a000-000000000003' $$,
  'el dueño puede cambiar el rol de otro usuario');

select lives_ok(
  $$ update public.profiles set active = false where id = '00000000-0000-4000-a000-000000000003' $$,
  'el dueño puede desactivar a otro usuario');

select * from finish();
rollback;
