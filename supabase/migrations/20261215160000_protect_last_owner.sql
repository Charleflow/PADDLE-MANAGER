-- =====================================================================
-- Padel Manager · Paso 2 · Siempre debe quedar al menos un dueño activo.
-- Evita que el dueño se baje el rol o se desactive por error y deje el
-- sistema sin nadie que pueda administrar usuarios y configuración.
-- =====================================================================

create or replace function private.ensure_active_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'owner' and old.active
     and (new.role <> 'owner' or not new.active)
     and not exists (
       select 1 from public.profiles
        where role = 'owner' and active and id <> old.id
     ) then
    raise exception 'Tiene que quedar al menos un dueño activo'
      using errcode = 'P0001', hint = 'last_owner';
  end if;
  return new;
end;
$$;

create trigger profiles_keep_one_owner
  before update of role, active on public.profiles
  for each row execute function private.ensure_active_owner();
