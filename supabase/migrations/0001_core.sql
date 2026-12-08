-- Venze core schema: players, crews, courts, zones, games, points, goals, feed, chat, safety.
-- Rules live in the database: nobody writes points, levels or results directly.

create extension if not exists pgcrypto;

-- ───────────────────────── rules: levels, tiers, modes ─────────────────────────

-- points needed to reach a level (cumulative). 200/level to 25, 300 to 50, 400 to 75, 500 to 100.
create or replace function public.points_for_level(l int) returns int
language sql immutable as $$
  select case
    when l <= 0 then 0
    when l <= 25 then 200 * l
    when l <= 50 then 5000 + 300 * (l - 25)
    when l <= 75 then 12500 + 400 * (l - 50)
    else 22500 + 500 * (least(l, 100) - 75)
  end
$$;

create or replace function public.level_for_points(p int) returns int
language sql immutable as $$
  select coalesce(max(l), 0) from generate_series(0, 100) l where public.points_for_level(l) <= greatest(p, 0)
$$;

-- 750 points after LVL 100 opens Platinum
create or replace function public.platinum_points() returns int language sql immutable as $$ select 35000 + 750 $$;

create or replace function public.tier_for(level int, platinum boolean) returns text
language sql immutable as $$
  select case when platinum then 'platinum'
    when level < 25 then 'graphite' when level < 50 then 'neon'
    when level < 75 then 'electric' else 'fire' end
$$;

create or replace function public.mode_min_level(m text) returns int
language sql immutable as $$
  select case
    when m in ('1v1','3v3','5v5','7v7','11v11','training','championship') then 0
    when m in ('penalties','freestyle') then 25
    when m in ('championship_pro','state','national') then 50
    when m = 'league' then 1000   -- Platinum only
    else null end
$$;

create or replace function public.mode_side_size(m text) returns int
language sql immutable as $$
  select case m when '1v1' then 1 when 'freestyle' then 1 when '3v3' then 3 when '5v5' then 5
    when 'penalties' then 5 when '7v7' then 7 when '11v11' then 11 when 'training' then 30 else 7 end
$$;

-- fewest checked-in players per side for a ranked result to count
create or replace function public.mode_min_checked_in(m text) returns int
language sql immutable as $$
  select case when public.mode_side_size(m) <= 5 then public.mode_side_size(m)
              when m = 'training' then 2 else public.mode_side_size(m) - 2 end
$$;

-- ───────────────────────── players ─────────────────────────

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_.]{3,20}$'),
  display_name text not null check (length(display_name) between 1 and 40),
  position text check (position in ('GK','DF','MF','FW')),
  foot text check (foot in ('left','right','both')),
  area text check (length(area) <= 60),          -- city/neighbourhood the player chose; never a live location
  bio text check (length(bio) <= 160),
  avatar_path text,
  is_minor boolean not null default false,       -- under 16: protected account
  created_at timestamptz not null default now()
);

create table if not exists public.profiles_private (
  id uuid primary key references public.profiles(id) on delete cascade,
  birth_date date not null
);

-- written only by the rules engine
create table if not exists public.player_stats (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  points int not null default 0,
  level int not null default 0,
  platinum boolean not null default false,
  verified boolean not null default false,       -- can review goals and keep score in Pro+ games
  fair_play int not null default 100 check (fair_play between 0 and 100),
  games int not null default 0, wins int not null default 0, draws int not null default 0, losses int not null default 0,
  goals_done int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.staff (user_id uuid primary key references auth.users(id) on delete cascade);

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.staff where user_id = auth.uid())
$$;

create or replace function public.my_level() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select case when platinum then 1000 else level end from public.player_stats where user_id = auth.uid()), -1)
$$;

create table if not exists public.follows (
  follower uuid not null references public.profiles(id) on delete cascade,
  followee uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

create table if not exists public.blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

create or replace function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a))
$$;

-- ───────────────────────── crews ─────────────────────────

create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 3 and 30),
  tag text not null check (tag ~ '^[A-Z0-9]{2,3}$'),
  area text check (length(area) <= 60),
  open boolean not null default true,            -- open: anyone can request; closed: invite only
  youth boolean not null default false,          -- youth crew: only under-16 players
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.crew_members (
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null unique references public.profiles(id) on delete cascade,  -- one crew per player
  role text not null default 'member' check (role in ('captain','member')),
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);

create table if not exists public.crew_requests (
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);

create or replace function public.my_crew() returns uuid
language sql stable security definer set search_path = public as $$
  select crew_id from public.crew_members where user_id = auth.uid()
$$;

create or replace function public.is_crew_captain(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.crew_members where crew_id = c and user_id = auth.uid() and role = 'captain')
$$;

-- ───────────────────────── courts and zones ─────────────────────────

create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 40),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  radius_m int not null default 1200,
  created_at timestamptz not null default now()
);

create table if not exists public.courts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 3 and 50),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  surface text not null default 'turf' check (surface in ('turf','grass','concrete','futsal','sand','indoor')),
  lit boolean not null default false,
  zone_id uuid references public.zones(id),
  added_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2) +
         cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- ───────────────────────── games ─────────────────────────

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 3 and 50),
  mode text not null check (mode in ('championship','championship_pro','state','national','league')),
  format text not null default '5v5' check (format in ('3v3','5v5','7v7','11v11')),
  size int not null check (size in (4, 8, 16)),
  court_id uuid references public.courts(id),
  starts_on date not null,
  status text not null default 'registration' check (status in ('registration','bracket','finished','cancelled')),
  winner_crew uuid references public.crews(id),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.tournament_entries (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  crew_id uuid not null references public.crews(id) on delete cascade,
  seed int,
  created_at timestamptz not null default now(),
  primary key (tournament_id, crew_id)
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (public.mode_min_level(mode) is not null),
  ranked boolean not null default true,
  court_id uuid not null references public.courts(id),
  starts_at timestamptz not null,
  duration_min int not null default 60 check (duration_min between 15 and 240),
  level_min int not null default 0 check (level_min between 0 and 100),
  level_max int not null default 100 check (level_max between 0 and 100),
  home_crew uuid references public.crews(id),
  away_crew uuid references public.crews(id),
  notes text check (length(notes) <= 200),
  status text not null default 'scheduled' check (status in ('scheduled','awaiting','confirmed','disputed','cancelled','expired')),
  home_score int, away_score int,
  tiebreak text check (tiebreak in ('home','away')),        -- tournament games can't end level
  first_report_at timestamptz,
  settled_at timestamptz,
  tournament_id uuid references public.tournaments(id) on delete cascade,
  round int, slot int,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  check (level_min <= level_max)
);
create index if not exists games_starts on public.games (starts_at);
create index if not exists games_court on public.games (court_id);

create table if not exists public.game_players (
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  side text not null check (side in ('home','away','scorekeeper')),
  captain boolean not null default false,
  joined_at timestamptz not null default now(),
  checked_in_at timestamptz,
  check_in_distance_m int,          -- how far from the court at check-in; the location itself is never stored
  primary key (game_id, user_id)
);

create table if not exists public.score_reports (
  game_id uuid not null references public.games(id) on delete cascade,
  reporter uuid not null references public.profiles(id),
  role text not null check (role in ('home','away','scorekeeper')),
  home_score int not null check (home_score between 0 and 99),
  away_score int not null check (away_score between 0 and 99),
  tiebreak text check (tiebreak in ('home','away')),
  created_at timestamptz not null default now(),
  primary key (game_id, role)
);

create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  raised_by uuid not null references public.profiles(id),
  reason text not null check (length(reason) between 3 and 300),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- ───────────────────────── points ─────────────────────────

create table if not exists public.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null,
  kind text not null check (kind in ('win','draw','participation','training','scorekeeper','goal','level_goal','admin')),
  game_id uuid references public.games(id) on delete set null,
  submission_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists ledger_user on public.points_ledger (user_id, created_at desc);

create table if not exists public.participation_bank (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  redeemed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

-- ───────────────────────── goals (missions) ─────────────────────────

create table if not exists public.goals (
  id text primary key,
  title text not null,
  details text not null,
  tier_min int not null default 0,
  points int not null default 0,
  level_up boolean not null default false,
  sort int not null default 0,
  active boolean not null default true
);

create table if not exists public.goal_submissions (
  id uuid primary key default gen_random_uuid(),
  goal_id text not null references public.goals(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.goal_reviews (
  submission_id uuid not null references public.goal_submissions(id) on delete cascade,
  reviewer uuid not null references public.profiles(id) on delete cascade,
  approve boolean not null,
  note text check (length(note) <= 140),
  created_at timestamptz not null default now(),
  primary key (submission_id, reviewer)
);

-- ───────────────────────── feed ─────────────────────────

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_path text not null,
  media_kind text not null check (media_kind in ('video','image')),
  caption text check (length(caption) <= 300),
  court_id uuid references public.courts(id) on delete set null,
  game_id uuid references public.games(id) on delete set null,
  crew_only boolean not null default false,
  hidden boolean not null default false,       -- set by staff after a report
  created_at timestamptz not null default now()
);
create index if not exists posts_new on public.posts (created_at desc);

create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

-- ───────────────────────── chat, notifications, reports ─────────────────────────

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  crew_id uuid references public.crews(id) on delete cascade,
  game_id uuid references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  check ((crew_id is null) <> (game_id is null))
);
create index if not exists messages_crew on public.messages (crew_id, id);
create index if not exists messages_game on public.messages (game_id, id);

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notif_user on public.notifications (user_id, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  message_id bigint references public.messages(id) on delete cascade,
  reason text not null check (length(reason) between 3 and 300),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.platinum_invites (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  invited_by uuid references auth.users(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
