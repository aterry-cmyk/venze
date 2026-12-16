-- 0024 · Console tools: announcements to players, hiding a post from the console (now logged), and a logged export.

-- an announcement from Venze: every player, or one country's; at most one every 10 minutes
create or replace function public.staff_broadcast(p_title text, p_body text, p_country text default null, p_link text default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int; t text := trim(coalesce(p_title, '')); b text := nullif(trim(coalesce(p_body, '')), ''); c text := nullif(trim(coalesce(p_country, '')), '');
  l text := nullif(trim(coalesce(p_link, '')), '');
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  if length(t) < 3 or length(t) > 80 then raise exception 'El título va de 3 a 80 caracteres.'; end if;
  if length(coalesce(b, '')) > 300 then raise exception 'El mensaje va hasta 300 caracteres.'; end if;
  if c is not null and c not in ('PE','US','CO','BR','SV') then raise exception 'Elige tu país.'; end if;
  if l is not null and l !~ '^/[a-z0-9/_-]*$' then raise exception 'El enlace tiene que ser una pantalla de la app.'; end if;
  if exists(select 1 from staff_audit where action = 'broadcast' and created_at > now() - interval '10 minutes') then
    raise exception 'Ya se envió un aviso hace menos de 10 minutos. Espera un poco.'; end if;
  insert into notifications (user_id, kind, title, body, link)
    select id, 'admin', t, b, l from profiles where c is null or country = c;
  get diagnostics n = row_count;
  perform staff_log('broadcast', null, coalesce(c, 'todos') || ' · ' || n || ' · ' || t);
  return n;
end $$;

-- hide or show a post from the console; the owner is in the log
create or replace function public.staff_hide_post(p uuid, h boolean) returns void
language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  update posts set hidden = h where id = p returning user_id into owner;
  if not found then raise exception 'Ese video no existe.'; end if;
  update reports set handled_at = now() where post_id = p and handled_at is null;
  perform staff_log(case when h then 'hide_post' else 'show_post' end, owner, p::text);
end $$;

-- the console writes down every player export (who, when, how many rows)
create or replace function public.staff_note_export(p_rows int, p_filter text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  perform staff_log('export_players', null, p_rows || ' filas' || coalesce(' · ' || nullif(left(p_filter, 120), ''), ''));
end $$;

revoke execute on function public.staff_broadcast(text, text, text, text) from public, anon;
revoke execute on function public.staff_note_export(int, text) from public, anon;
grant execute on function public.staff_broadcast(text, text, text, text), public.staff_note_export(int, text) to authenticated;
