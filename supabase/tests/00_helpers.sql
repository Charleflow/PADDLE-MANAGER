-- Se ejecuta primero (orden alfabético). Prepara pgTAP y ayudas para los tests.
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
select has_extension('pgtap', 'pgTAP disponible');
select * from finish();
commit;
