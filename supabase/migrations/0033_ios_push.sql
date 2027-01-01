-- 0033 · Push notifications on the iPhone app.
-- The app registers with Apple's push service and saves its device token here. Every push that goes to a player's
-- browsers (push_out, from 0027) now also lists their iPhones, and the app's /api/push route delivers those through
-- Apple (APNs) with the Apple push key. Tokens Apple says are gone are removed with ios_gone (push key only).

create table if not exists public.ios_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique check (token ~ '^[0-9a-f]{64,200}$'),
  env text not null default 'production' check (env in ('sandbox', 'production')),
  lang text not null default 'es' check (lang in ('es','en','pt')),
  created_at timestamptz not null default now()
);
create index if not exists ios_devices_user on public.ios_devices (user_id);
alter table public.ios_devices enable row level security;
drop policy if exists ios_read on public.ios_devices;
create policy ios_read on public.ios_devices for select to authenticated using (user_id = auth.uid());
drop policy if exists ios_delete on public.ios_devices;
create policy ios_delete on public.ios_devices for delete to authenticated using (user_id = auth.uid());
-- writes go through save_ios_device (a phone moves to whoever signs in on it)

create or replace function public.save_ios_device(p_token text, p_env text default 'production', p_lang text default 'es') returns void
language plpgsql security definer set search_path = public as $$
declare tok text := lower(coalesce(p_token, ''));
begin
  if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero.'; end if;
  if tok !~ '^[0-9a-f]{64,200}$' then raise exception 'Ese dispositivo no se pudo registrar.'; end if;
  if (select count(*) from ios_devices where user_id = auth.uid() and token <> tok) >= 10 then
    delete from ios_devices where id = (select id from ios_devices where user_id = auth.uid() order by created_at limit 1);
  end if;
  insert into ios_devices (user_id, token, env, lang)
  values (auth.uid(), tok, case when p_env = 'sandbox' then 'sandbox' else 'production' end, case when p_lang in ('es','en','pt') then p_lang else 'es' end)
  on conflict (token) do update set user_id = excluded.user_id, env = excluded.env, lang = excluded.lang, created_at = now();
end $$;

create or replace function public.remove_ios_device(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from ios_devices where token = lower(p_token) and user_id = auth.uid()
$$;

-- the app reports tokens Apple says are gone (only with the push key)
create or replace function public.ios_gone(p_key text, p_tokens text[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_key is null or p_key is distinct from (select value from app_private where key = 'push_key') then raise exception 'No autorizado.'; end if;
  delete from ios_devices where token = any(p_tokens);
  get diagnostics n = row_count;
  return n;
end $$;

-- who has any device at all (browser or iPhone): chat only pushes to them
create or replace function public.has_push_device(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from push_subscriptions where user_id = p_user) or exists(select 1 from ios_devices where user_id = p_user)
$$;

-- same as 0027, plus the players' iPhones in "ios"
create or replace function public.push_out(p_users uuid[], p_title text, p_body text, p_link text, p_tag text) returns void
language plpgsql security definer set search_path = public as $$
declare url text := (select value from app_private where key = 'push_url');
  k text := (select value from app_private where key = 'push_key');
  subs jsonb; ios jsonb;
begin
  if url is null or k is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then return; end if;
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'lang', s.lang))
    into subs from push_subscriptions s where s.user_id = any(p_users);
  select jsonb_agg(jsonb_build_object('token', d.token, 'env', d.env, 'lang', d.lang))
    into ios from ios_devices d where d.user_id = any(p_users);
  if subs is null and ios is null then return; end if;
  perform net.http_post(
    url := url,
    body := jsonb_build_object('subs', coalesce(subs, '[]'::jsonb), 'ios', coalesce(ios, '[]'::jsonb), 'title', left(p_title, 120), 'body', left(coalesce(p_body, ''), 200),
                               'link', case when p_link ~ '^/[A-Za-z0-9/_?=&.-]*$' then p_link else '/notifications' end, 'tag', p_tag),
    params := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-key', k),
    timeout_milliseconds := 5000);
exception when others then
  -- a push must never stop the thing that caused it
  raise warning 'push_out failed: %', sqlerrm;
end $$;

-- same as 0027, but counting iPhones as devices too
create or replace function public.push_message() returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid[]; title text; link text; tag text;
  sender text := coalesce((select display_name from profiles where id = new.user_id), 'Venze');
begin
  if new.crew_id is not null then
    select array_agg(m.user_id) into who from crew_members m
      where m.crew_id = new.crew_id and m.user_id <> new.user_id and not blocked_between(m.user_id, new.user_id)
        and has_push_device(m.user_id);
    title := coalesce((select name from crews where id = new.crew_id), 'Chat del equipo');
    link := '/crew/chat'; tag := 'crew-' || new.crew_id;
  else
    select array_agg(distinct p.user_id) into who from game_players p
      where p.game_id = new.game_id and p.user_id <> new.user_id and not blocked_between(p.user_id, new.user_id)
        and has_push_device(p.user_id);
    title := 'Chat del partido'; link := '/games/' || new.game_id; tag := 'game-' || new.game_id;
  end if;
  if who is not null then perform push_out(who, title, sender || ': ' || left(new.body, 120), link, tag); end if;
  return new;
end $$;

revoke execute on function public.save_ios_device(text, text, text) from public, anon;
grant execute on function public.save_ios_device(text, text, text) to authenticated;
revoke execute on function public.remove_ios_device(text) from public, anon;
grant execute on function public.remove_ios_device(text) to authenticated;
revoke execute on function public.ios_gone(text, text[]) from public;
grant execute on function public.ios_gone(text, text[]) to anon, authenticated;
revoke execute on function public.has_push_device(uuid) from public, anon, authenticated;
revoke execute on function public.push_out(uuid[], text, text, text, text), public.push_message() from public, anon, authenticated;

-- ───────────── the Apple push key, pasted in the console like the other keys ─────────────
-- APNS_KEY_ID: the key's 10-character id. APNS_KEY_P8: the AuthKey_XXXX.p8 file's text; pasted into one line the
-- header, footer and line breaks are dropped, so only the key itself is kept (the server puts the PEM back together).
create or replace function public.box_key_names() returns text[] language sql immutable as $$
  select array['ANTHROPIC_API_KEY','OPENAI_API_KEY','YOUTUBE_API_KEY','GOOGLE_MAPS_API_KEY','META_ACCESS_TOKEN','META_IG_USER_ID','META_IG_USERNAME','APNS_KEY_ID','APNS_KEY_P8']
$$;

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
  if p_name = 'APNS_KEY_P8' then
    v := regexp_replace(regexp_replace(v, '-----(BEGIN|END) PRIVATE KEY-----', '', 'g'), '\s', '', 'g');
  end if;
  if p_name = 'META_IG_USER_ID' then
    if v !~ '^\d{5,25}$' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  elsif p_name = 'META_IG_USERNAME' then
    if v !~ '^[a-z0-9._]{1,30}$' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  elsif p_name = 'APNS_KEY_ID' then
    if v !~ '^[A-Z0-9]{10}$' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  elsif p_name = 'APNS_KEY_P8' then
    if v !~ '^[A-Za-z0-9+/]+={0,2}$' or length(v) not between 100 and 400 then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  elsif length(v) < 20 or length(v) > 500 or v ~ '\s' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  insert into app_private (key, value) values ('key:' || p_name, v)
    on conflict (key) do update set value = excluded.value;
  perform staff_log('set_key', null, p_name || ' · guardada');
end $$;
