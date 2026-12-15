begin;
select plan(4);
-- Martina (seed): reserva de hoy confirmada, $30.000 con seña de $10.000
select is((select bookings_count::int from public.customer_summaries
            where id = '10000000-0000-4000-a000-000000000001'), 1, 'cuenta las reservas');
select is((select due_cents from public.customer_summaries
            where id = '10000000-0000-4000-a000-000000000001'), 2000000::bigint, 'saldo pendiente de $ 20.000');
-- Valentina: una cancelada con seña devuelta, una solicitud pendiente
select is((select cancelled_count::int from public.customer_summaries
            where id = '10000000-0000-4000-a000-000000000005'), 1, 'cuenta las cancelaciones');
select is((select due_cents from public.customer_summaries
            where id = '10000000-0000-4000-a000-000000000005'), 0::bigint, 'una cancelada no genera deuda');
select * from finish();
rollback;
