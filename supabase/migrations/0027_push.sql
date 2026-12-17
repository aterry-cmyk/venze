-- 0027 · Push notifications.
-- Each phone or browser that allows notifications saves a subscription here. When a notification row is
-- written (someone joined your game, a result, a like…) or a chat message arrives, the database asks the app's
-- /api/push route to deliver it (pg_net, fire and forget). The route checks a shared key, sends the push with
-- the VAPID keys, and tells the database which subscriptions are gone. A reminder goes out before each game.
-- app_private keys (set by hand, never in a migration): push_url (the app's /api/push address), push_key.

do $$ begin
  if exists(select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end $$;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 8 and 100),
  lang text not null default 'es' check (lang in ('es','en','pt')),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_read on public.push_subscriptions;
create policy push_read on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists push_delete on public.push_subscriptions;
create policy push_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());
-- writes go through save_push_subscription (a device moves to whoever signs in on it)

create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_lang text default 'es') returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero.'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'Ese dispositivo no se pudo registrar.'; end if;
  if (select count(*) from push_subscriptions where user_id = auth.uid() and endpoint <> p_endpoint) >= 10 then
    delete from push_subscriptions where id = (select id from push_subscriptions where user_id = auth.uid() order by created_at limit 1);
  end if;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth, lang)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, case when p_lang in ('es','en','pt') then p_lang else 'es' end)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, created_at = now();
end $$;

create or replace function public.remove_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- the app reports subscriptions the push service says are gone (only with the push key)
create or replace function public.push_gone(p_key text, p_endpoints text[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_key is null or p_key is distinct from (select value from app_private where key = 'push_key') then raise exception 'No autorizado.'; end if;
  delete from push_subscriptions where endpoint = any(p_endpoints);
  get diagnostics n = row_count;
  return n;
end $$;

-- ───────────── sending ─────────────
-- hands one message for these players' devices to the app; does nothing until push_url and push_key are set
create or replace function public.push_out(p_users uuid[], p_title text, p_body text, p_link text, p_tag text) returns void
language plpgsql security definer set search_path = public as $$
declare url text := (select value from app_private where key = 'push_url');
  k text := (select value from app_private where key = 'push_key');
  subs jsonb;
begin
  if url is null or k is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then return; end if;
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'lang', s.lang))
    into subs from push_subscriptions s where s.user_id = any(p_users);
  if subs is null then return; end if;
  perform net.http_post(
    url := url,
    body := jsonb_build_object('subs', subs, 'title', left(p_title, 120), 'body', left(coalesce(p_body, ''), 200),
                               'link', case when p_link ~ '^/[A-Za-z0-9/_?=&.-]*$' then p_link else '/notifications' end, 'tag', p_tag),
    params := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json', 'x-push-key', k),
    timeout_milliseconds := 5000);
exception when others then
  -- a push must never stop the thing that caused it
  raise warning 'push_out failed: %', sqlerrm;
end $$;

-- every notification row also goes to the player's devices
create or replace function public.push_notification() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform push_out(array[new.user_id], new.title, new.body, coalesce(new.link, '/notifications'), new.kind);
  return new;
end $$;
drop trigger if exists push_notification on public.notifications;
create trigger push_notification after insert on public.notifications for each row execute function public.push_notification();

-- chat: the team (or the game's players), not the sender and not anyone who blocked them; one notification per chat on the phone
create or replace function public.push_message() returns trigger language plpgsql security definer set search_path = public as $$
declare who uuid[]; title text; link text; tag text;
  sender text := coalesce((select display_name from profiles where id = new.user_id), 'Venze');
begin
  if new.crew_id is not null then
    select array_agg(m.user_id) into who from crew_members m
      where m.crew_id = new.crew_id and m.user_id <> new.user_id and not blocked_between(m.user_id, new.user_id)
        and exists(select 1 from push_subscriptions s where s.user_id = m.user_id);
    title := coalesce((select name from crews where id = new.crew_id), 'Chat del equipo');
    link := '/crew/chat'; tag := 'crew-' || new.crew_id;
  else
    select array_agg(distinct p.user_id) into who from game_players p
      where p.game_id = new.game_id and p.user_id <> new.user_id and not blocked_between(p.user_id, new.user_id)
        and exists(select 1 from push_subscriptions s where s.user_id = p.user_id);
    title := 'Chat del partido'; link := '/games/' || new.game_id; tag := 'game-' || new.game_id;
  end if;
  if who is not null then perform push_out(who, title, sender || ': ' || left(new.body, 120), link, tag); end if;
  return new;
end $$;
drop trigger if exists push_message on public.messages;
create trigger push_message after insert on public.messages for each row execute function public.push_message();

-- ───────────── a reminder before each game ─────────────
alter table public.games add column if not exists reminded_at timestamptz;

create or replace function public.remind_due() returns int
language plpgsql security definer set search_path = public as $$
declare g record; n int := 0;
begin
  for g in select x.id, c.name court from games x join courts c on c.id = x.court_id
      where x.status = 'scheduled' and x.reminded_at is null and x.starts_at > now() and x.starts_at <= now() + interval '1 hour'
      for update of x skip locked loop
    update games set reminded_at = now() where id = g.id;
    perform notify(p.user_id, 'reminder', 'Tu partido empieza en menos de una hora', g.court || ' · llega 10 minutos antes para el check-in.', '/games/' || g.id)
      from game_players p where p.game_id = g.id;
    n := n + 1;
  end loop;
  return n;
end $$;

do $$ begin
  if exists(select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'venze-remind';
    perform cron.schedule('venze-remind', '*/5 * * * *', 'select public.remind_due()');
  end if;
end $$;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
revoke execute on function public.remove_push_subscription(text) from public, anon;
grant execute on function public.remove_push_subscription(text) to authenticated;
revoke execute on function public.push_gone(text, text[]) from public;
grant execute on function public.push_gone(text, text[]) to anon, authenticated;
revoke execute on function public.push_out(uuid[], text, text, text, text), public.push_notification(), public.push_message(), public.remind_due() from public, anon, authenticated;
