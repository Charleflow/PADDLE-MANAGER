-- =====================================================================
-- Padel Manager · Paso 10 · Bandeja de WhatsApp
-- El webhook (service_role) guarda los mensajes; el personal solo puede
-- marcarlos como atendidos o vincularlos a la solicitud que cargó.
-- =====================================================================

create index whatsapp_messages_inbound_idx on public.whatsapp_messages (direction, status, created_at desc);

revoke update on public.whatsapp_messages from authenticated;
grant update (status, request_id, customer_id) on public.whatsapp_messages to authenticated;

create policy "personal atiende mensajes" on public.whatsapp_messages
  for update to authenticated
  using ((select private.is_staff()) and direction = 'inbound')
  with check ((select private.is_staff()) and direction = 'inbound' and status in ('received', 'handled'));
