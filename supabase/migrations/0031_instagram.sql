-- 0031 · Clubs' Instagram Reels in the feed, pulled automatically.
-- Venze's own Instagram professional account asks Meta for each club's public Reels (Business Discovery);
-- the feed plays them with Instagram's own embed player, nothing is downloaded. The connection (a Page token
-- and the Instagram account id) is saved like the other console keys: staff save it, nobody reads it back.

alter table public.teams
  add column if not exists instagram text check (instagram ~ '^[a-z0-9._]{1,30}$'),
  add column if not exists ig_fetched_at timestamptz;

alter table public.team_videos add column if not exists source text not null default 'youtube' check (source in ('youtube','instagram'));
alter table public.team_videos drop constraint if exists team_videos_video_id_check;
alter table public.team_videos drop constraint if exists team_videos_id_shape;
alter table public.team_videos add constraint team_videos_id_shape check (
  (source = 'youtube' and video_id ~ '^[A-Za-z0-9_-]{11}$') or (source = 'instagram' and video_id ~ '^[A-Za-z0-9_-]{6,40}$'));

-- the console's key names: the Meta connection joins the four API keys
create or replace function public.box_key_names() returns text[] language sql immutable as $$
  select array['ANTHROPIC_API_KEY','OPENAI_API_KEY','YOUTUBE_API_KEY','GOOGLE_MAPS_API_KEY','META_ACCESS_TOKEN','META_IG_USER_ID','META_IG_USERNAME']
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
  if p_name = 'META_IG_USER_ID' then
    if v !~ '^\d{5,25}$' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  elsif p_name = 'META_IG_USERNAME' then
    if v !~ '^[a-z0-9._]{1,30}$' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  elsif length(v) < 20 or length(v) > 500 or v ~ '\s' then raise exception 'Esa clave no tiene el formato correcto.'; end if;
  insert into app_private (key, value) values ('key:' || p_name, v)
    on conflict (key) do update set value = excluded.value;
  perform staff_log('set_key', null, p_name || ' · guardada');
end $$;

-- staff set a club's official Instagram (the username, without @); a change fetches it again
create or replace function public.staff_set_team_instagram(p_id text, p_username text) returns void
language plpgsql security definer set search_path = public as $$
declare v text := nullif(lower(trim(coalesce(p_username, ''))), '');
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  if v is not null and v !~ '^[a-z0-9._]{1,30}$' then raise exception 'Ese usuario de Instagram no es válido.'; end if;
  update teams set instagram = v, ig_fetched_at = case when instagram is distinct from v then null else ig_fetched_at end where id = p_id;
  if not found then raise exception 'Ese equipo no existe.'; end if;
  if v is null then delete from team_videos where team_id = p_id and source = 'instagram'; end if;
  perform staff_log('team_instagram', null, p_id || ' · ' || coalesce('@' || v, 'quitado'));
end $$;

-- the server: is this club due its Reels (every 3 hours)? Claims it so only one request fetches
create or replace function public.claim_team_reels(p_key text, p_team text) returns text
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  if p_key is distinct from (select value from app_private where key = 'ingest_key') then raise exception 'No autorizado.'; end if;
  update teams set ig_fetched_at = now() where id = p_team and active and instagram is not null
    and (ig_fetched_at is null or ig_fetched_at < now() - interval '3 hours')
  returning instagram into u;
  return u;
end $$;

-- the server saves a club's newest Reels (shortcodes from their links) and keeps 30
create or replace function public.ingest_team_reels(p_key text, p_team text, p_reels jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_key is distinct from (select value from app_private where key = 'ingest_key') then raise exception 'No autorizado.'; end if;
  insert into team_videos (team_id, video_id, title, channel_title, published_at, short, source)
  select p_team, r->>'id', left(coalesce(r->>'caption', ''), 200), left(r->>'author', 100), (r->>'published')::timestamptz, true, 'instagram'
  from jsonb_array_elements(p_reels) r
  where (r->>'id') ~ '^[A-Za-z0-9_-]{6,40}$'
  on conflict (team_id, video_id) do update set title = excluded.title;
  get diagnostics n = row_count;
  delete from team_videos t where t.team_id = p_team and t.source = 'instagram' and t.video_id not in (
    select video_id from team_videos where team_id = p_team and source = 'instagram' order by published_at desc limit 30);
  return n;
end $$;

-- YouTube's save keeps its own 30 + 30 and leaves the Reels alone
create or replace function public.ingest_team_videos(p_key text, p_team text, p_videos jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_key is distinct from (select value from app_private where key = 'ingest_key') then raise exception 'No autorizado.'; end if;
  insert into team_videos (team_id, video_id, title, channel_title, published_at, short)
  select p_team, v->>'id', left(v->>'title', 200), left(v->>'channel', 100), (v->>'published')::timestamptz, coalesce((v->>'short')::boolean, false)
  from jsonb_array_elements(p_videos) v
  where (v->>'id') ~ '^[A-Za-z0-9_-]{11}$'
  on conflict (team_id, video_id) do update set title = excluded.title, short = team_videos.short or excluded.short;
  get diagnostics n = row_count;
  delete from team_videos t where t.team_id = p_team and t.source = 'youtube' and t.video_id not in (
    (select video_id from team_videos where team_id = p_team and source = 'youtube' and not short order by published_at desc limit 30)
    union all
    (select video_id from team_videos where team_id = p_team and source = 'youtube' and short order by published_at desc limit 30));
  return n;
end $$;

revoke all on function public.staff_set_team_instagram(text, text) from public, anon;
grant execute on function public.staff_set_team_instagram(text, text) to authenticated;
revoke all on function public.claim_team_reels(text, text), public.ingest_team_reels(text, text, jsonb) from public;
grant execute on function public.claim_team_reels(text, text), public.ingest_team_reels(text, text, jsonb) to anon, authenticated;
revoke all on function public.ingest_team_videos(text, text, jsonb) from public;
grant execute on function public.ingest_team_videos(text, text, jsonb) to anon, authenticated;
