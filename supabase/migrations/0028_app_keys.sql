-- 0028 · API keys pasted in the console (Ajustes → Integraciones) instead of Vercel.
-- Saved in app_private as 'key:<NAME>' (RLS on, no policies: nobody reads it through the API).
-- Staff can save or remove one but never read it back; the app's server reads them with INGEST_KEY,
-- which only the server has. Every save is written to the staff audit log by name, never by value.

create or replace function public.box_key_names() returns text[] language sql immutable as $$
  select array['ANTHROPIC_API_KEY','OPENAI_API_KEY','YOUTUBE_API_KEY','GOOGLE_MAPS_API_KEY']
$$;

-- staff: save (or, with an empty value, remove) one key
create or replace function public.staff_set_app_key(p_name text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
declare v text := nullif(trim(coalesce(p_value, '')), '');
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  if p_name is null or not (p_name = any(box_key_names())) then raise exception 'Esa clave no existe.'; end if;
  if v is null then
    delete from app_private where key = 'key:' || p_name;
    perform staff_log('set_key', null, p_name || ' · quitada');
    return;
  end if;
  if length(v) < 20 or length(v) > 500 or v ~ '\s' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  insert into app_private (key, value) values ('key:' || p_name, v)
    on conflict (key) do update set value = excluded.value;
  perform staff_log('set_key', null, p_name || ' · guardada');
end $$;

-- staff: which keys are saved (names only)
create or replace function public.staff_app_keys() returns text[]
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  return coalesce((select array_agg(substr(key, 5) order by key) from app_private where key like 'key:%'), '{}');
end $$;

-- the app's server: the saved keys, only with the server's own ingest key
create or replace function public.app_keys(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if p_key is null or p_key is distinct from (select value from app_private where key = 'ingest_key') then raise exception 'No autorizado.'; end if;
  return coalesce((select jsonb_object_agg(substr(key, 5), value) from app_private where key like 'key:%'), '{}'::jsonb);
end $$;

revoke execute on function public.staff_set_app_key(text, text), public.staff_app_keys() from public, anon;
grant execute on function public.staff_set_app_key(text, text), public.staff_app_keys() to authenticated;
revoke execute on function public.app_keys(text) from public;
grant execute on function public.app_keys(text) to anon, authenticated;
