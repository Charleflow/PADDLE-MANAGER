-- =====================================================================
-- Padel Manager · Paso 5 · Resumen de cada cliente
-- Cuántas veces reservó, canceló y no vino, cuándo juega la próxima vez,
-- cuánto pagó y cuánto debe. Respeta RLS (security_invoker).
-- =====================================================================

create view public.customer_summaries
with (security_invoker = true)
as
select
  c.id,
  c.full_name,
  c.phone_e164,
  c.email,
  c.notes,
  c.created_at,
  count(b.id) filter (where b.status in ('confirmed', 'completed')) as bookings_count,
  count(b.id) filter (where b.status = 'cancelled') as cancelled_count,
  count(b.id) filter (where b.status = 'no_show') as no_show_count,
  max(b.starts_at) filter (where b.status <> 'cancelled' and b.starts_at <= now()) as last_played_at,
  min(b.starts_at) filter (where b.status = 'confirmed' and b.starts_at > now()) as next_booking_at,
  coalesce(sum(bb.paid_cents), 0)::bigint as paid_cents,
  coalesce(sum(greatest(bb.balance_cents, 0)) filter (where b.status <> 'cancelled'), 0)::bigint as due_cents,
  (select count(*) from public.booking_requests r where r.customer_id = c.id and r.status = 'pending')
    as pending_requests
from public.customers c
left join public.bookings b on b.customer_id = c.id and b.kind = 'reservation'
left join public.booking_balances bb on bb.booking_id = b.id
group by c.id;

revoke all on public.customer_summaries from anon;
grant select on public.customer_summaries to authenticated;
