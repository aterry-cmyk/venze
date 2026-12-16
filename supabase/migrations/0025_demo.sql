-- 0025 · A demo world in the same database.
-- A demo account (profiles.demo) sees only demo players, courts, games, teams, events and posts; real players
-- never see any of them. The rule is enforced by restrictive RLS policies, so every existing screen and query
-- follows it without being changed. Owner rows are stamped by triggers and joins across worlds are refused.
-- Only the database owner sets the flag; nobody can switch it on or off from the app.

alter table public.profiles    add column if not exists demo boolean not null default false;
alter table public.courts      add column if not exists demo boolean not null default false;
alter table public.games       add column if not exists demo boolean not null default false;
alter table public.crews       add column if not exists demo boolean not null default false;
alter table public.tournaments add column if not exists demo boolean not null default false;
alter table public.posts       add column if not exists demo boolean not null default false;

-- ───────────── which world ─────────────
create or replace function public.is_demo_user(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select demo from profiles where id = u), false)
$$;

-- the signed-in player's world (signed out and the server are the real world)
create or replace function public.viewer_demo() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select demo from profiles where id = auth.uid()), false)
$$;

-- ───────────── the flag can't be changed from the app ─────────────
create or replace function public.guard_profile() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    if new.id <> old.id or new.is_minor <> old.is_minor or new.handle <> old.handle or new.created_at <> old.created_at then
      raise exception 'That can''t be changed here.';
    end if;
    if (new.invited_by is distinct from old.invited_by or new.onboarded_at is distinct from old.onboarded_at)
       and coalesce(current_setting('venze.flow', true), '') <> '1' then
      raise exception 'That can''t be changed here.';
    end if;
  end if;
  -- not even staff: the demo flag is set only by the database owner
  if new.demo is distinct from old.demo and auth.uid() is not null then raise exception 'That can''t be changed here.'; end if;
  return new;
end $$;
alter function public.guard_profile() set search_path = public;

-- ───────────── new rows take their owner's world ─────────────
create or replace function public.stamp_world() returns trigger language plpgsql set search_path = public as $$
declare owner uuid;
begin
  -- one statement per table: a record only has its own table's columns
  if tg_table_name = 'courts' then owner := new.added_by;
  elsif tg_table_name = 'posts' then owner := new.user_id;
  else owner := new.created_by;
  end if;
  if owner is not null then new.demo := is_demo_user(owner);
  elsif auth.uid() is not null then new.demo := viewer_demo();
  end if;
  if tg_table_name = 'games' then
    if new.demo <> coalesce((select demo from courts where id = new.court_id), false) then
      raise exception 'Esa cancha no está disponible.'; end if;
  end if;
  return new;
end $$;

do $$ declare t text;
begin
  foreach t in array array['courts','games','crews','tournaments','posts'] loop
    execute format('drop trigger if exists stamp_world on public.%I', t);
    execute format('create trigger stamp_world before insert on public.%I for each row execute function public.stamp_world()', t);
  end loop;
end $$;

-- the world never changes after a row is made
create or replace function public.keep_world() returns trigger language plpgsql as $$
begin
  if new.demo is distinct from old.demo and auth.uid() is not null then raise exception 'That can''t be changed here.'; end if;
  return new;
end $$;
do $$ declare t text;
begin
  foreach t in array array['courts','games','crews','tournaments','posts'] loop
    execute format('drop trigger if exists keep_world on public.%I', t);
    execute format('create trigger keep_world before update on public.%I for each row execute function public.keep_world()', t);
  end loop;
end $$;

-- ───────────── no joining across worlds ─────────────
create or replace function public.same_world() returns trigger language plpgsql set search_path = public as $$
declare a boolean; b boolean;
begin
  case tg_table_name
    when 'game_players' then a := is_demo_user(new.user_id); b := (select demo from games where id = new.game_id);
    when 'crew_members' then a := is_demo_user(new.user_id); b := (select demo from crews where id = new.crew_id);
    when 'crew_requests' then a := is_demo_user(new.user_id); b := (select demo from crews where id = new.crew_id);
    when 'likes' then a := is_demo_user(new.user_id); b := (select demo from posts where id = new.post_id);
    when 'comments' then a := is_demo_user(new.user_id); b := (select demo from posts where id = new.post_id);
    when 'follows' then a := is_demo_user(new.follower); b := is_demo_user(new.followee);
    when 'messages' then a := is_demo_user(new.user_id);
      b := coalesce((select demo from crews where id = new.crew_id), (select demo from games where id = new.game_id));
    when 'tournament_entries' then a := (select demo from crews where id = new.crew_id); b := (select demo from tournaments where id = new.tournament_id);
    when 'reports' then a := is_demo_user(new.reporter);
      b := coalesce((select demo from posts where id = new.post_id), case when new.user_id is not null then is_demo_user(new.user_id) end, a);
    else a := true; b := true;
  end case;
  if a is distinct from coalesce(b, a) then raise exception 'No disponible.'; end if;
  return new;
end $$;

do $$ declare t text;
begin
  foreach t in array array['game_players','crew_members','crew_requests','likes','comments','follows','messages','tournament_entries','reports'] loop
    execute format('drop trigger if exists same_world on public.%I', t);
    execute format('create trigger same_world before insert on public.%I for each row execute function public.same_world()', t);
  end loop;
end $$;

-- ───────────── what each world can read (restrictive: added on top of every existing rule) ─────────────
do $$ declare r record;
begin
  for r in select * from (values
    ('profiles',      'demo = (select public.viewer_demo())'),
    ('courts',        'demo = (select public.viewer_demo())'),
    ('games',         'demo = (select public.viewer_demo())'),
    ('crews',         'demo = (select public.viewer_demo())'),
    ('tournaments',   'demo = (select public.viewer_demo())'),
    ('posts',         'demo = (select public.viewer_demo())'),
    ('player_stats',  'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('season_points', 'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('trophies',      'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('game_players',  'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('crew_members',  'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('likes',         'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('comments',      'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('messages',      'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('goal_submissions', 'public.is_demo_user(user_id) = (select public.viewer_demo())'),
    ('follows',       'public.is_demo_user(follower) = (select public.viewer_demo()) and public.is_demo_user(followee) = (select public.viewer_demo())'),
    ('tournament_entries', 'exists(select 1 from public.tournaments x where x.id = tournament_id and x.demo = (select public.viewer_demo()))'),
    ('score_reports', 'public.is_demo_user(reporter) = (select public.viewer_demo())')
  ) v(tbl, cond) loop
    execute format('drop policy if exists %I on public.%I', r.tbl || '_world', r.tbl);
    execute format('create policy %I on public.%I as restrictive for select to authenticated using (%s)', r.tbl || '_world', r.tbl, r.cond);
  end loop;
end $$;

create index if not exists profiles_demo on public.profiles (demo) where demo;

-- ───────────── functions that read past RLS ─────────────
create or replace function public.nearby_courts(p_lat double precision, p_lng double precision, p_km double precision default 15)
returns table (id uuid, name text, lat double precision, lng double precision, surface text, lit boolean, zone_id uuid, distance_m double precision, upcoming int)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.lat, c.lng, c.surface, c.lit, c.zone_id, distance_m(c.lat, c.lng, p_lat, p_lng) d,
    (select count(*)::int from games g where g.court_id = c.id and g.status = 'scheduled' and g.starts_at > now() - interval '2 hours')
  from courts c where distance_m(c.lat, c.lng, p_lat, p_lng) <= p_km * 1000 and c.demo = viewer_demo()
  order by d limit 200
$$;

-- the console counts real players and games only
create or replace function public.staff_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  select jsonb_build_object(
    'players', (select count(*) from profiles where not demo),
    'players_7d', (select count(*) from profiles where not demo and created_at > now() - interval '7 days'),
    'players_30d', (select count(*) from profiles where not demo and created_at > now() - interval '30 days'),
    'minors', (select count(*) from profiles where not demo and is_minor),
    'verified', (select count(*) from player_stats s where verified and not is_demo_user(s.user_id)),
    'suspended', (select count(*) from player_stats s where suspended_until > now() and not is_demo_user(s.user_id)),
    'games_upcoming', (select count(*) from games where not demo and starts_at > now() and status = 'scheduled'),
    'games_7d', (select count(*) from games where not demo and starts_at between now() - interval '7 days' and now() and status <> 'cancelled'),
    'games_paid_30d', (select count(*) from games where not demo and starts_at > now() - interval '30 days' and coalesce(cost_total, 0) > 0),
    'games_free_30d', (select count(*) from games where not demo and starts_at > now() - interval '30 days' and coalesce(cost_total, 0) = 0),
    'courts', (select count(*) from courts where not demo),
    'crews', (select count(*) from crews where not demo),
    'posts_7d', (select count(*) from posts where not demo and created_at > now() - interval '7 days'),
    'reports_open', (select count(*) from reports where handled_at is null and coalesce(source, 'user') <> 'ai' and not is_demo_user(reporter)),
    'held_open', (select count(*) from reports where handled_at is null and source = 'ai' and not is_demo_user(reporter)),
    'disputes_open', (select count(*) from disputes d join games g on g.id = d.game_id where d.resolved_at is null and not g.demo),
    'demo_players', (select count(*) from profiles where demo),
    'by_country', (select coalesce(jsonb_agg(jsonb_build_object('country', c,
        'players', (select count(*) from profiles p where not p.demo and p.country = c),
        'games_30d', (select count(*) from games g where not g.demo and g.country = c and g.starts_at > now() - interval '30 days'),
        'courts', (select count(*) from courts k where not k.demo and k.country = c),
        'crews', (select count(*) from crews w where not w.demo and w.country = c)) order by c), '[]')
      from unnest(array['PE','US','CO','BR','SV']) c),
    'signups', (select jsonb_agg(jsonb_build_object('day', d::date, 'n',
        (select count(*) from profiles p where not p.demo and p.created_at >= d and p.created_at < d + interval '1 day')) order by d)
      from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') d)
  ) into r;
  return r;
end $$;

-- announcements go to real players only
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
    select id, 'admin', t, b, l from profiles where not demo and (c is null or country = c);
  get diagnostics n = row_count;
  perform staff_log('broadcast', null, coalesce(c, 'todos') || ' · ' || n || ' · ' || t);
  return n;
end $$;

-- staff can't be added from the demo world
create or replace function public.demo_not_staff() returns trigger language plpgsql set search_path = public as $$
begin
  if is_demo_user(new.user_id) then raise exception 'Una cuenta demo no puede ser del equipo.'; end if;
  return new;
end $$;
drop trigger if exists demo_not_staff on public.staff;
create trigger demo_not_staff before insert on public.staff for each row execute function public.demo_not_staff();

revoke execute on function public.is_demo_user(uuid) from public, anon;
grant execute on function public.is_demo_user(uuid) to authenticated;
revoke execute on function public.viewer_demo() from public, anon;
grant execute on function public.viewer_demo() to authenticated;
revoke execute on function public.stamp_world(), public.keep_world(), public.same_world(), public.demo_not_staff() from public, anon, authenticated;
