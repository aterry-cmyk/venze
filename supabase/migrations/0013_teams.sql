-- Favourite teams: a club and a national team on every profile, and the latest videos from each team's
-- official YouTube channels for the feed. Videos are only ever played with YouTube's own embed player.

create table if not exists public.teams (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (length(name) between 2 and 40),
  kind text not null check (kind in ('club','national')),
  country text not null check (country ~ '^[A-Z]{2}$'),
  league text check (length(league) <= 40),
  color1 text check (color1 ~ '^#[0-9A-Fa-f]{6}$'),
  color2 text check (color2 ~ '^#[0-9A-Fa-f]{6}$'),
  youtube_channels text[] not null default '{}',
  fetched_at timestamptz,
  active boolean not null default true,
  sort int not null default 100
);
alter table public.teams enable row level security;
drop policy if exists teams_read on public.teams;
create policy teams_read on public.teams for select to authenticated, anon using (true);

create table if not exists public.team_videos (
  team_id text not null references public.teams(id) on delete cascade,
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (length(title) <= 200),
  channel_title text check (length(channel_title) <= 100),
  published_at timestamptz not null,
  added_at timestamptz not null default now(),
  primary key (team_id, video_id)
);
create index if not exists team_videos_recent on public.team_videos(team_id, published_at desc);
alter table public.team_videos enable row level security;
drop policy if exists team_videos_read on public.team_videos;
create policy team_videos_read on public.team_videos for select to authenticated using (true);

alter table public.profiles
  add column if not exists fav_club text references public.teams(id) on delete set null,
  add column if not exists fav_national text references public.teams(id) on delete set null;

-- the server's key for writing videos; no policies, so only security-definer functions can read it
create table if not exists public.app_private (key text primary key, value text not null);
alter table public.app_private enable row level security;

create or replace function public.set_fav_teams(p_club text, p_national text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero.'; end if;
  if p_club is not null and not exists(select 1 from teams where id = p_club and kind = 'club' and active) then raise exception 'Elige un club de la lista.'; end if;
  if p_national is not null and not exists(select 1 from teams where id = p_national and kind = 'national' and active) then raise exception 'Elige una selección de la lista.'; end if;
  update profiles set fav_club = nullif(p_club, ''), fav_national = nullif(p_national, '') where id = auth.uid();
end $$;

-- staff link a team to its official YouTube channel(s) (channel ids, resolved by the server from handles)
create or replace function public.staff_save_team(p_id text, p_name text, p_kind text, p_country text, p_league text, p_color1 text, p_color2 text, p_channels text[], p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  if exists(select 1 from unnest(coalesce(p_channels, '{}')) c where c !~ '^UC[A-Za-z0-9_-]{22}$') then raise exception 'Revisa los canales de YouTube.'; end if;
  insert into teams (id, name, kind, country, league, color1, color2, youtube_channels, active)
  values (lower(trim(p_id)), trim(p_name), p_kind, upper(p_country), nullif(trim(p_league), ''), nullif(p_color1, ''), nullif(p_color2, ''), coalesce(p_channels, '{}'), coalesce(p_active, true))
  on conflict (id) do update set name = excluded.name, kind = excluded.kind, country = excluded.country, league = excluded.league,
    color1 = excluded.color1, color2 = excluded.color2, youtube_channels = excluded.youtube_channels, active = excluded.active,
    fetched_at = case when teams.youtube_channels is distinct from excluded.youtube_channels then null else teams.fetched_at end;
end $$;

-- the server checks whether a team is due a refresh (every 3 hours) and claims it, so only one request fetches
create or replace function public.claim_team_refresh(p_key text, p_team text) returns text[]
language plpgsql security definer set search_path = public as $$
declare chans text[];
begin
  if p_key is distinct from (select value from app_private where key = 'ingest_key') then raise exception 'No autorizado.'; end if;
  update teams set fetched_at = now() where id = p_team and active and cardinality(youtube_channels) > 0
    and (fetched_at is null or fetched_at < now() - interval '3 hours')
  returning youtube_channels into chans;
  return chans;
end $$;

create or replace function public.ingest_team_videos(p_key text, p_team text, p_videos jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_key is distinct from (select value from app_private where key = 'ingest_key') then raise exception 'No autorizado.'; end if;
  insert into team_videos (team_id, video_id, title, channel_title, published_at)
  select p_team, v->>'id', left(v->>'title', 200), left(v->>'channel', 100), (v->>'published')::timestamptz
  from jsonb_array_elements(p_videos) v
  where (v->>'id') ~ '^[A-Za-z0-9_-]{11}$'
  on conflict (team_id, video_id) do update set title = excluded.title;
  get diagnostics n = row_count;
  -- keep the 30 newest per team
  delete from team_videos t where t.team_id = p_team and t.video_id not in (
    select video_id from team_videos where team_id = p_team order by published_at desc limit 30);
  return n;
end $$;

revoke all on function public.set_fav_teams(text, text) from public, anon;
grant execute on function public.set_fav_teams(text, text) to authenticated;
revoke all on function public.staff_save_team(text,text,text,text,text,text,text,text[],boolean) from public, anon;
grant execute on function public.staff_save_team(text,text,text,text,text,text,text,text[],boolean) to authenticated;
revoke all on function public.claim_team_refresh(text, text) from public;
grant execute on function public.claim_team_refresh(text, text) to anon, authenticated;
revoke all on function public.ingest_team_videos(text, text, jsonb) from public;
grant execute on function public.ingest_team_videos(text, text, jsonb) to anon, authenticated;

-- the starting list: Peru's clubs, the big clubs from other leagues, and national teams. Staff can add more.
insert into public.teams (id, name, kind, country, league, color1, color2, sort) values
 ('alianza-lima','Alianza Lima','club','PE','Perú','#0B1F4B','#FFFFFF',1),
 ('universitario','Universitario','club','PE','Perú','#F2E6C9','#8B1E2D',2),
 ('sporting-cristal','Sporting Cristal','club','PE','Perú','#5BC2E7','#FFFFFF',3),
 ('melgar','FBC Melgar','club','PE','Perú','#D7182A','#111111',4),
 ('cienciano','Cienciano','club','PE','Perú','#C8102E','#FFFFFF',5),
 ('sport-boys','Sport Boys','club','PE','Perú','#F49AC1','#111111',6),
 ('cusco-fc','Cusco FC','club','PE','Perú',null,null,10),
 ('adt','ADT','club','PE','Perú',null,null,10),
 ('alianza-atletico','Alianza Atlético','club','PE','Perú',null,null,10),
 ('atletico-grau','Atlético Grau','club','PE','Perú',null,null,10),
 ('deportivo-garcilaso','Deportivo Garcilaso','club','PE','Perú',null,null,10),
 ('utc','UTC','club','PE','Perú',null,null,10),
 ('sport-huancayo','Sport Huancayo','club','PE','Perú',null,null,10),
 ('los-chankas','Los Chankas','club','PE','Perú',null,null,10),
 ('comerciantes-unidos','Comerciantes Unidos','club','PE','Perú',null,null,10),
 ('juan-pablo-ii','Juan Pablo II College','club','PE','Perú',null,null,10),
 ('ayacucho-fc','Ayacucho FC','club','PE','Perú',null,null,10),
 ('binacional','Deportivo Binacional','club','PE','Perú',null,null,10),
 ('mannucci','Carlos A. Mannucci','club','PE','Perú',null,null,10),
 ('municipal','Deportivo Municipal','club','PE','Perú',null,null,10),
 ('san-martin','Universidad San Martín','club','PE','Perú',null,null,10),
 ('alianza-universidad','Alianza Universidad','club','PE','Perú',null,null,10),
 ('real-madrid','Real Madrid','club','ES','España','#FFFFFF','#FEBE10',20),
 ('barcelona','FC Barcelona','club','ES','España','#A50044','#004D98',21),
 ('atletico-madrid','Atlético de Madrid','club','ES','España','#CB3524','#FFFFFF',22),
 ('man-city','Manchester City','club','GB','Inglaterra','#6CABDD','#FFFFFF',30),
 ('man-united','Manchester United','club','GB','Inglaterra','#DA291C','#FBE122',31),
 ('liverpool','Liverpool','club','GB','Inglaterra','#C8102E','#FFFFFF',32),
 ('arsenal','Arsenal','club','GB','Inglaterra','#EF0107','#FFFFFF',33),
 ('chelsea','Chelsea','club','GB','Inglaterra','#034694','#FFFFFF',34),
 ('bayern','Bayern Múnich','club','DE','Alemania','#DC052D','#FFFFFF',40),
 ('dortmund','Borussia Dortmund','club','DE','Alemania','#FDE100','#000000',41),
 ('juventus','Juventus','club','IT','Italia','#000000','#FFFFFF',50),
 ('inter','Inter de Milán','club','IT','Italia','#0068A8','#000000',51),
 ('milan','AC Milan','club','IT','Italia','#FB090B','#000000',52),
 ('napoli','Napoli','club','IT','Italia','#12A0D7','#FFFFFF',53),
 ('psg','Paris Saint-Germain','club','FR','Francia','#004170','#DA291C',60),
 ('boca','Boca Juniors','club','AR','Argentina','#103F79','#F3B229',70),
 ('river','River Plate','club','AR','Argentina','#FFFFFF','#E30613',71),
 ('flamengo','Flamengo','club','BR','Brasil','#C52613','#000000',80),
 ('palmeiras','Palmeiras','club','BR','Brasil','#006437','#FFFFFF',81),
 ('inter-miami','Inter Miami','club','US','Estados Unidos','#F7B5CD','#231F20',90),
 ('sel-peru','Perú','national','PE',null,'#D91023','#FFFFFF',1),
 ('sel-argentina','Argentina','national','AR',null,'#75AADB','#FFFFFF',2),
 ('sel-brasil','Brasil','national','BR',null,'#FEDF00','#009C3B',3),
 ('sel-uruguay','Uruguay','national','UY',null,'#7EB6E0','#FFFFFF',4),
 ('sel-colombia','Colombia','national','CO',null,'#FCD116','#003893',5),
 ('sel-chile','Chile','national','CL',null,'#D52B1E','#0039A6',6),
 ('sel-ecuador','Ecuador','national','EC',null,'#FFD100','#034EA2',7),
 ('sel-paraguay','Paraguay','national','PY',null,'#D52B1E','#FFFFFF',8),
 ('sel-bolivia','Bolivia','national','BO',null,'#007934','#F9E300',9),
 ('sel-venezuela','Venezuela','national','VE',null,'#7B1F2C','#FFFFFF',10),
 ('sel-mexico','México','national','MX',null,'#006847','#FFFFFF',11),
 ('sel-espana','España','national','ES',null,'#AA151B','#F1BF00',20),
 ('sel-francia','Francia','national','FR',null,'#002395','#FFFFFF',21),
 ('sel-inglaterra','Inglaterra','national','GB',null,'#FFFFFF','#CF081F',22),
 ('sel-alemania','Alemania','national','DE',null,'#FFFFFF','#000000',23),
 ('sel-portugal','Portugal','national','PT',null,'#DA291C','#046A38',24),
 ('sel-italia','Italia','national','IT',null,'#0066CC','#FFFFFF',25),
 ('sel-paises-bajos','Países Bajos','national','NL',null,'#F36C21','#FFFFFF',26),
 ('sel-eeuu','Estados Unidos','national','US',null,'#0A3161','#B31942',27)
on conflict (id) do nothing;
