begin;
select plan(7);

-- Lo que guarda el webhook (corre como service_role, sin RLS).
insert into public.whatsapp_messages (id, direction, wa_message_id, phone_e164, body) values
  ('40000000-0000-4000-a000-000000000001', 'inbound', 'wamid.test1', '+5493880000099', 'Hola, ¿hay turno mañana a las 18?'),
  ('40000000-0000-4000-a000-000000000002', 'outbound', 'wamid.test2', '+5493880000099', 'Confirmado');

set local role authenticated;
-- Recepción
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-000000000003", "role": "authenticated"}';

select is((select count(*)::int from public.whatsapp_messages where phone_e164 = '+5493880000099'),
  2, 'el personal ve los mensajes');
select lives_ok(
  $$ update public.whatsapp_messages set status = 'handled' where id = '40000000-0000-4000-a000-000000000001' $$,
  'recepción marca un mensaje como atendido');
select is((select status from public.whatsapp_messages where id = '40000000-0000-4000-a000-000000000001'),
  'handled', 'queda atendido');
select throws_ok(
  $$ update public.whatsapp_messages set body = 'otro texto' where id = '40000000-0000-4000-a000-000000000001' $$,
  '42501', null, 'el texto recibido no se puede cambiar');
update public.whatsapp_messages set status = 'handled' where id = '40000000-0000-4000-a000-000000000002';
select is((select status from public.whatsapp_messages where id = '40000000-0000-4000-a000-000000000002'),
  'received', 'los mensajes enviados no los toca el personal');
select throws_ok(
  $$ insert into public.whatsapp_messages (direction, phone_e164, body) values ('inbound', '+5493880000098', 'falso') $$,
  '42501', null, 'desde la app no se inventan mensajes');
select throws_ok(
  $$ update public.whatsapp_messages set status = 'cualquiera' where id = '40000000-0000-4000-a000-000000000001' $$,
  '42501', null, 'solo estados válidos');

select * from finish();
rollback;
