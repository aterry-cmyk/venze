-- Official Venze events: groups → semis → final, rosters with waivers, QR check-in, public read.

alter table public.tournaments
  add column if not exists slug text unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  add column if not exists structure text not null default 'knockout' check (structure in ('knockout','groups')),
  add column if not exists official boolean not null default false,
  add column if not exists prize text check (length(prize) <= 80),
  add column if not exists description text check (length(description) <= 600),
  add column if not exists venue_note text check (length(venue_note) <= 120),
  add column if not exists kickoff_at timestamptz,
  add column if not exists registration_closes_at timestamptz,
  add column if not exists min_age int not null default 18 check (min_age between 13 and 30),
  add column if not exists roster_min int not null default 5 check (roster_min between 1 and 15),
  add column if not exists roster_max int not null default 10 check (roster_max between 1 and 25),
  add column if not exists invite_only boolean not null default false,
  add column if not exists prize_paid_at timestamptz,
  add column if not exists waiver_version text not null default '2026-12-v1';

alter table public.tournament_entries add column if not exists group_name text check (group_name in ('A','B'));
alter table public.games add column if not exists stage text check (stage in ('group','round','semi','final'));
alter table public.games add column if not exists group_name text check (group_name in ('A','B'));

-- the venue check-in code is a secret: no policies, read only through event_code()
create table if not exists public.tournament_private (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  checkin_code text not null
);
alter table public.tournament_private enable row level security;

create table if not exists public.tournament_roster (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  waiver_accepted_at timestamptz,
  waiver_version text,
  checked_in_at timestamptz,
  added_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);
alter table public.tournament_roster enable row level security;
drop policy if exists roster_read on public.tournament_roster;
create policy roster_read on public.tournament_roster for select to authenticated using (
  user_id = auth.uid() or crew_id = public.my_crew() or public.is_staff()
  or exists(select 1 from public.tournaments t where t.id = tournament_id and t.created_by = auth.uid())
);

create or replace function public.age_on(u uuid, d date) returns int
language sql stable security definer set search_path = public as $$
  select extract(year from age(d, birth_date))::int from profiles_private where id = u
$$;

create or replace function public.can_run_event(p_t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_staff() or exists(select 1 from tournaments where id = p_t and created_by = auth.uid())
$$;

-- ───────── create ─────────
create or replace function public.staff_create_event(
  p_name text, p_slug text, p_format text, p_court uuid, p_kickoff timestamptz, p_closes timestamptz,
  p_prize text, p_description text, p_venue_note text, p_min_age int default 18, p_size int default 8,
  p_structure text default 'groups', p_invite_only boolean default false
) returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if not is_staff() then raise exception 'Only Venze staff create official events.'; end if;
  if p_structure = 'groups' and p_size <> 8 then raise exception 'Groups + knockout needs exactly 8 crews.'; end if;
  if p_kickoff < now() then raise exception 'Pick a kickoff in the future.'; end if;
  if p_closes is not null and p_closes > p_kickoff then raise exception 'Registration has to close before kickoff.'; end if;
  insert into tournaments (name, mode, format, size, court_id, starts_on, created_by, slug, structure, official, prize, description,
                           venue_note, kickoff_at, registration_closes_at, min_age, roster_min, roster_max, invite_only)
  values (trim(p_name), 'championship', p_format, p_size, p_court, (p_kickoff at time zone 'UTC')::date, auth.uid(), lower(trim(p_slug)),
          p_structure, true, nullif(trim(p_prize), ''), nullif(trim(p_description), ''), nullif(trim(p_venue_note), ''),
          p_kickoff, coalesce(p_closes, p_kickoff - interval '1 day'), coalesce(p_min_age, 18),
          mode_side_size(p_format), mode_side_size(p_format) * 2, coalesce(p_invite_only, false))
  returning id into t;
  insert into tournament_private (tournament_id, checkin_code) values (t, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)));
  return t;
end $$;

-- ───────── registration ─────────
create or replace function public._register_roster(p_t uuid, p_crew uuid, p_users uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments; u uuid; n int := coalesce(array_length(p_users, 1), 0); cr crews;
begin
  select * into t from tournaments where id = p_t for update;
  if not found or not t.official then raise exception 'Event not found.'; end if;
  if t.status <> 'registration' then raise exception 'Registration is closed.'; end if;
  if now() > coalesce(t.registration_closes_at, t.kickoff_at) then raise exception 'Registration closed.'; end if;
  select * into cr from crews where id = p_crew;
  if cr.youth and t.min_age >= 16 then raise exception 'This event is for players % and older.', t.min_age; end if;
  if n < t.roster_min or n > t.roster_max then raise exception 'A roster needs % to % players.', t.roster_min, t.roster_max; end if;
  if (select count(distinct x) from unnest(p_users) x) <> n then raise exception 'A player is listed twice.'; end if;
  foreach u in array p_users loop
    if not exists(select 1 from crew_members where crew_id = p_crew and user_id = u) then raise exception 'Everyone on the roster has to be in the crew.'; end if;
    if coalesce(age_on(u, (t.kickoff_at at time zone 'UTC')::date), 0) < t.min_age then
      raise exception '% is under % on event day.', (select display_name from profiles where id = u), t.min_age; end if;
    if exists(select 1 from tournament_roster where tournament_id = p_t and user_id = u and crew_id <> p_crew) then
      raise exception '% is already on another roster.', (select display_name from profiles where id = u); end if;
  end loop;
  if not exists(select 1 from tournament_entries where tournament_id = p_t and crew_id = p_crew) then
    if (select count(*) from tournament_entries where tournament_id = p_t) >= t.size then raise exception 'This event is full.'; end if;
    insert into tournament_entries (tournament_id, crew_id) values (p_t, p_crew);
  end if;
  delete from tournament_roster where tournament_id = p_t and crew_id = p_crew and not (user_id = any(p_users));
  insert into tournament_roster (tournament_id, crew_id, user_id) select p_t, p_crew, x from unnest(p_users) x on conflict do nothing;
  perform notify(x, 'event', 'You''re on the roster: ' || t.name, 'Accept the waiver so you can play.', '/championships/' || p_t)
  from unnest(p_users) x where not exists(select 1 from tournament_roster r where r.tournament_id = p_t and r.user_id = x and r.waiver_accepted_at is not null);
end $$;

create or replace function public.register_crew(p_t uuid, p_users uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := my_crew();
begin
  if c is null or not is_crew_captain(c) then raise exception 'Your crew captain registers the crew.'; end if;
  if (select invite_only from tournaments where id = p_t) then raise exception 'This event is invite only.'; end if;
  perform _register_roster(p_t, c, p_users);
end $$;

create or replace function public.staff_register_crew(p_t uuid, p_crew uuid, p_users uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  perform _register_roster(p_t, p_crew, p_users);
end $$;

create or replace function public.withdraw_crew(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := my_crew();
begin
  if c is null or not is_crew_captain(c) then raise exception 'Only your captain can withdraw the crew.'; end if;
  if (select status from tournaments where id = p_t) <> 'registration' then raise exception 'The event has started.'; end if;
  delete from tournament_roster where tournament_id = p_t and crew_id = c;
  delete from tournament_entries where tournament_id = p_t and crew_id = c;
end $$;

create or replace function public.accept_waiver(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update tournament_roster r set waiver_accepted_at = now(), waiver_version = t.waiver_version
  from tournaments t where t.id = r.tournament_id and r.tournament_id = p_t and r.user_id = auth.uid();
  if not found then raise exception 'You''re not on a roster for this event.'; end if;
end $$;

-- ───────── seating players into event games ─────────
create or replace function public._seat(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; side text; c uuid; cap uuid;
begin
  select * into g from games where id = p_game;
  foreach side in array array['home','away'] loop
    c := case when side = 'home' then g.home_crew else g.away_crew end;
    continue when c is null;
    select r.user_id into cap from tournament_roster r join crew_members m on m.user_id = r.user_id and m.crew_id = c
      where r.tournament_id = g.tournament_id and r.crew_id = c and r.waiver_accepted_at is not null
      order by (m.role = 'captain') desc, r.added_at limit 1;
    insert into game_players (game_id, user_id, side, captain, checked_in_at)
    select p_game, r.user_id, side, r.user_id = cap, r.checked_in_at
    from tournament_roster r where r.tournament_id = g.tournament_id and r.crew_id = c and r.waiver_accepted_at is not null
    on conflict (game_id, user_id) do nothing;
  end loop;
end $$;

-- ───────── start: draw groups and build the schedule ─────────
create or replace function public.start_event(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments; crews uuid[]; short text; a uuid[]; b uuid[]; slot int := 0; pairs int[][] := array[[1,2],[3,4],[1,3],[2,4],[1,4],[2,3]];
        k int; g uuid; ko timestamptz;
begin
  select * into t from tournaments where id = p_t for update;
  if not can_run_event(p_t) then raise exception 'Only the organiser can start it.'; end if;
  if not t.official then raise exception 'Use the bracket start for crew championships.'; end if;
  if t.status <> 'registration' then raise exception 'Already started.'; end if;
  select array_agg(crew_id order by random()) into crews from tournament_entries where tournament_id = p_t;
  if coalesce(array_length(crews, 1), 0) <> t.size then raise exception 'You need % crews (you have %).', t.size, coalesce(array_length(crews, 1), 0); end if;
  select string_agg(c.name, ', ') into short from tournament_entries e join crews c on c.id = e.crew_id
  where e.tournament_id = p_t and (select count(*) from tournament_roster r where r.tournament_id = p_t and r.crew_id = e.crew_id and r.waiver_accepted_at is not null) < t.roster_min;
  if short is not null then raise exception 'Not enough signed waivers yet: %.', short; end if;
  ko := coalesce(t.kickoff_at, now());
  if t.structure = 'groups' then
    a := crews[1:4]; b := crews[5:8];
    update tournament_entries set group_name = case when crew_id = any(a) then 'A' else 'B' end where tournament_id = p_t;
    -- three rounds per group; groups A and B play at the same time on two pitches, 30 minutes per round slot
    for k in 1..6 loop
      insert into games (mode, ranked, court_id, starts_at, duration_min, home_crew, away_crew, tournament_id, round, slot, stage, group_name, created_by)
      values (t.format, true, t.court_id, ko + make_interval(mins => ((k + 1) / 2 - 1) * 30), 25, a[pairs[k][1]], a[pairs[k][2]], p_t, 1, k, 'group', 'A', auth.uid())
      returning id into g; perform _seat(g);
      insert into games (mode, ranked, court_id, starts_at, duration_min, home_crew, away_crew, tournament_id, round, slot, stage, group_name, created_by)
      values (t.format, true, t.court_id, ko + make_interval(mins => ((k + 1) / 2 - 1) * 30), 25, b[pairs[k][1]], b[pairs[k][2]], p_t, 1, 6 + k, 'group', 'B', auth.uid())
      returning id into g; perform _seat(g);
    end loop;
    insert into games (mode, ranked, court_id, starts_at, duration_min, tournament_id, round, slot, stage, created_by)
    values (t.format, true, t.court_id, ko + interval '100 minutes', 25, p_t, 2, 1, 'semi', auth.uid()),
           (t.format, true, t.court_id, ko + interval '100 minutes', 25, p_t, 2, 2, 'semi', auth.uid()),
           (t.format, true, t.court_id, ko + interval '140 minutes', 30, p_t, 3, 1, 'final', auth.uid());
  else
    perform start_tournament(p_t, ko);
    update games set stage = case when round = (select max(round) from games where tournament_id = p_t) then 'final'
                                  when round = (select max(round) - 1 from games where tournament_id = p_t) then 'semi' else 'round' end
    where tournament_id = p_t;
    perform _seat(id) from games where tournament_id = p_t and home_crew is not null;
  end if;
  update tournaments set status = 'bracket' where id = p_t;
  perform notify(r.user_id, 'event', t.name || ' is on', 'Check in with the QR code at the venue.', '/championships/' || p_t)
  from tournament_roster r where r.tournament_id = p_t and r.waiver_accepted_at is not null;
end $$;

-- ───────── standings ─────────
create or replace function public.event_standings(p_t uuid)
returns table (group_name text, crew_id uuid, name text, tag text, played int, won int, drawn int, lost int, gf int, ga int, gd int, pts int)
language sql stable security definer set search_path = public as $$
  with r as (
    select g.group_name, g.home_crew crew, g.home_score f, g.away_score a from games g where g.tournament_id = p_t and g.stage = 'group' and g.status = 'confirmed'
    union all
    select g.group_name, g.away_crew, g.away_score, g.home_score from games g where g.tournament_id = p_t and g.stage = 'group' and g.status = 'confirmed'
  )
  select e.group_name, e.crew_id, c.name, c.tag,
    count(r.crew)::int, count(*) filter (where r.f > r.a)::int, count(*) filter (where r.f = r.a)::int, count(*) filter (where r.f < r.a)::int,
    coalesce(sum(r.f), 0)::int, coalesce(sum(r.a), 0)::int, coalesce(sum(r.f - r.a), 0)::int,
    (3 * count(*) filter (where r.f > r.a) + count(*) filter (where r.f = r.a))::int
  from tournament_entries e join crews c on c.id = e.crew_id left join r on r.crew = e.crew_id
  where e.tournament_id = p_t and e.group_name is not null
  group by e.group_name, e.crew_id, c.name, c.tag
  order by e.group_name, 12 desc, 11 desc, 9 desc, c.name
$$;

-- ───────── advancement (called from settle_game) ─────────
create or replace function public._advance_event(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; t tournaments; r text; win uuid; nxt uuid; a1 uuid; a2 uuid; b1 uuid; b2 uuid;
begin
  select * into g from games where id = p_game;
  select * into t from tournaments where id = g.tournament_id;
  r := game_result(g);
  win := case when r = 'home' then g.home_crew when r = 'away' then g.away_crew end;
  if t.structure = 'groups' and g.stage = 'group' then
    if exists(select 1 from games where tournament_id = t.id and stage = 'group' and status <> 'confirmed') then return; end if;
    select crew_id into a1 from event_standings(t.id) s where s.group_name = 'A' limit 1;
    select crew_id into a2 from event_standings(t.id) s where s.group_name = 'A' offset 1 limit 1;
    select crew_id into b1 from event_standings(t.id) s where s.group_name = 'B' limit 1;
    select crew_id into b2 from event_standings(t.id) s where s.group_name = 'B' offset 1 limit 1;
    update games set home_crew = a1, away_crew = b2 where tournament_id = t.id and stage = 'semi' and slot = 1 returning id into nxt; perform _seat(nxt);
    update games set home_crew = b1, away_crew = a2 where tournament_id = t.id and stage = 'semi' and slot = 2 returning id into nxt; perform _seat(nxt);
    perform notify(r2.user_id, 'event', 'Semi-finals are set', null, '/championships/' || t.id)
    from tournament_roster r2 where r2.tournament_id = t.id and r2.crew_id in (a1, a2, b1, b2);
    return;
  end if;
  if g.stage = 'final' or (t.structure = 'knockout' and g.round = (select max(round) from games where tournament_id = t.id)) then
    update tournaments set status = 'finished', winner_crew = win where id = t.id;
    perform notify(r2.user_id, 'event', 'Champions: ' || (select name from crews where id = win), t.name, '/championships/' || t.id)
    from tournament_roster r2 where r2.tournament_id = t.id;
    return;
  end if;
  select id into nxt from games where tournament_id = t.id and round = g.round + 1 and slot = (g.slot + 1) / 2;
  if (g.slot % 2) = 1 then update games set home_crew = win where id = nxt; else update games set away_crew = win where id = nxt; end if;
  perform _seat(nxt);
end $$;

-- settle_game: tournament games now advance through _advance_event (official events) or the bracket (crew championships)
create or replace function public.settle_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; r text; p record; ok boolean; hrs numeric; farmed int; opp uuid; nh int; na int; nxt uuid; win_crew uuid; is_event boolean;
begin
  select * into g from games where id = p_game for update;
  if g.settled_at is not null then return; end if;
  update games set settled_at = now() where id = p_game;

  if g.mode = 'training' then
    if (select count(*) from game_players where game_id = p_game and checked_in_at is not null) < 2 then return; end if;
    for p in select * from game_players where game_id = p_game and checked_in_at is not null loop
      hrs := least((extract(epoch from (g.starts_at + make_interval(mins => g.duration_min) - greatest(p.checked_in_at, g.starts_at))) + 300) / 3600, 2);
      if floor(hrs) >= 1 then perform award(p.user_id, 25 * floor(hrs)::int, 'training', p_game, null, 'Training'); end if;
    end loop;
    return;
  end if;

  r := game_result(g);
  select count(*) into nh from game_players where game_id = p_game and side = 'home' and checked_in_at is not null;
  select count(*) into na from game_players where game_id = p_game and side = 'away' and checked_in_at is not null;
  ok := g.ranked and nh >= mode_min_checked_in(g.mode) and na >= mode_min_checked_in(g.mode);

  for p in select * from game_players where game_id = p_game and side in ('home','away') loop
    if p.checked_in_at is null then
      if g.tournament_id is null then update player_stats set fair_play = greatest(fair_play - 5, 0) where user_id = p.user_id; end if;
      continue;
    end if;
    update player_stats set games = games + 1,
      wins = wins + (r = p.side)::int, losses = losses + (r <> p.side and r <> 'draw')::int, draws = draws + (r = 'draw')::int
      where user_id = p.user_id;
    if not ok then continue; end if;
    opp := case when p.side = 'home' then g.away_crew else g.home_crew end;
    farmed := 0;
    if opp is not null and g.tournament_id is null then
      select count(*) into farmed from games x join game_players y on y.game_id = x.id and y.user_id = p.user_id
      where x.id <> p_game and x.status = 'confirmed' and x.settled_at > now() - interval '7 days' and x.tournament_id is null
        and ((y.side = 'home' and x.away_crew = opp) or (y.side = 'away' and x.home_crew = opp));
    end if;
    if farmed >= 3 then
      perform notify(p.user_id, 'points', 'No points this time', 'You''ve played this crew 3 times this week. Play someone new to earn.', '/games/' || p_game);
      continue;
    end if;
    insert into participation_bank (user_id, game_id) values (p.user_id, p_game) on conflict do nothing;
    if r = p.side then perform award(p.user_id, 100, 'win', p_game);
    elsif r = 'draw' then perform award(p.user_id, 25, 'draw', p_game); end if;
  end loop;

  if ok then
    perform award(user_id, 25, 'scorekeeper', p_game, null, 'Kept the score')
    from game_players where game_id = p_game and side = 'scorekeeper' and checked_in_at is not null;
  end if;

  if g.tournament_id is not null then
    select official into is_event from tournaments where id = g.tournament_id;
    if is_event then perform _advance_event(p_game); return; end if;
    win_crew := case when r = 'home' then g.home_crew else g.away_crew end;
    if g.round = (select max(round) from games where tournament_id = g.tournament_id) and
       (select count(*) from games where tournament_id = g.tournament_id and round = g.round) = 1 then
      update tournaments set status = 'finished', winner_crew = win_crew where id = g.tournament_id;
    else
      select id into nxt from games where tournament_id = g.tournament_id and round = g.round + 1 and slot = (g.slot + 1) / 2;
      if (g.slot % 2) = 1 then update games set home_crew = win_crew where id = nxt;
      else update games set away_crew = win_crew where id = nxt; end if;
    end if;
  end if;
end $$;

-- group games may end level; knockout games still need a winner
create or replace function public.needs_winner(g games) returns boolean language sql immutable as $$
  select g.tournament_id is not null and coalesce(g.stage, 'round') <> 'group'
$$;

create or replace function public.report_score(p_game uuid, p_home int, p_away int, p_tiebreak text default null) returns text
language plpgsql security definer set search_path = public as $$
declare g games; me game_players; v_role text; rh score_reports; ra score_reports; rs score_reports;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Game not found.'; end if;
  if g.mode = 'training' then raise exception 'Training has no score. Points land when the session ends.'; end if;
  if g.status not in ('scheduled','awaiting') then raise exception 'This result is already %.', g.status; end if;
  if g.home_crew is null and g.tournament_id is not null and g.away_crew is null then raise exception 'The teams for this game aren''t set yet.'; end if;
  if now() < g.starts_at + interval '10 minutes' then raise exception 'You can report the score after kick-off.'; end if;
  select * into me from game_players where game_id = p_game and user_id = auth.uid();
  if not found or me.checked_in_at is null then raise exception 'Only checked-in captains or the scorekeeper can report the score.'; end if;
  if me.side = 'scorekeeper' then v_role := 'scorekeeper'; elsif me.captain then v_role := me.side;
  else raise exception 'Only captains or the scorekeeper can report the score.'; end if;
  if p_home < 0 or p_away < 0 or p_home > 99 or p_away > 99 then raise exception 'Check the score.'; end if;
  if p_home = p_away and needs_winner(g) and p_tiebreak is null then raise exception 'A knockout game needs a winner. Add who won on penalties.'; end if;

  insert into score_reports (game_id, reporter, role, home_score, away_score, tiebreak)
  values (p_game, auth.uid(), v_role, p_home, p_away, case when p_home = p_away and needs_winner(g) then p_tiebreak end)
  on conflict on constraint score_reports_pkey do update set home_score = excluded.home_score, away_score = excluded.away_score, tiebreak = excluded.tiebreak, created_at = now();

  select * into rh from score_reports where game_id = p_game and score_reports.role = 'home';
  select * into ra from score_reports where game_id = p_game and score_reports.role = 'away';
  select * into rs from score_reports where game_id = p_game and score_reports.role = 'scorekeeper';

  if rh.game_id is not null and ra.game_id is not null then
    if (rh.home_score, rh.away_score, coalesce(rh.tiebreak,'')) = (ra.home_score, ra.away_score, coalesce(ra.tiebreak,'')) then
      perform confirm_game(p_game, rh.home_score, rh.away_score, rh.tiebreak); return 'confirmed';
    end if;
    if rs.game_id is null then
      update games set status = 'disputed' where id = p_game;
      insert into disputes (game_id, raised_by, reason) values (p_game, auth.uid(), 'Captains reported different scores.');
      perform notify(user_id, 'dispute', 'The captains disagree on the score', 'Three verified players will review it.', '/games/' || p_game)
      from game_players where game_id = p_game and (captain or side = 'scorekeeper');
      return 'disputed';
    end if;
  end if;
  if rs.game_id is not null then
    if rh.game_id is not null and (rh.home_score, rh.away_score, coalesce(rh.tiebreak,'')) = (rs.home_score, rs.away_score, coalesce(rs.tiebreak,'')) then
      perform confirm_game(p_game, rs.home_score, rs.away_score, rs.tiebreak); return 'confirmed'; end if;
    if ra.game_id is not null and (ra.home_score, ra.away_score, coalesce(ra.tiebreak,'')) = (rs.home_score, rs.away_score, coalesce(rs.tiebreak,'')) then
      perform confirm_game(p_game, rs.home_score, rs.away_score, rs.tiebreak); return 'confirmed'; end if;
    if rh.game_id is not null and ra.game_id is not null then
      update games set status = 'disputed' where id = p_game;
      insert into disputes (game_id, raised_by, reason) values (p_game, auth.uid(), 'No two reports match.');
      return 'disputed';
    end if;
  end if;
  update games set status = 'awaiting', first_report_at = coalesce(first_report_at, now()) where id = p_game;
  perform notify(user_id, 'confirm', 'Confirm the score: ' || p_home || '–' || p_away,
    'It counts once the other captain confirms, or automatically in 2 hours.', '/games/' || p_game)
  from game_players where game_id = p_game and captain and user_id <> auth.uid();
  return 'awaiting';
end $$;

-- event games: rosters are managed by the event, not by joining
create or replace function public.join_crew_side(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; v_side text; c uuid := my_crew();
begin
  select * into g from games where id = p_game for update;
  if g.tournament_id is not null and (select official from tournaments where id = g.tournament_id) then
    raise exception 'This is an event game. Your captain registers the roster.'; end if;
  v_side := case when c = g.home_crew then 'home' when c = g.away_crew then 'away' end;
  if v_side is null then raise exception 'Your crew isn''t in this game.'; end if;
  if exists(select 1 from game_players where game_id = p_game and user_id = auth.uid()) then raise exception 'You''re already in.'; end if;
  if g.status <> 'scheduled' then raise exception 'This game is closed.'; end if;
  if side_count(p_game, v_side) >= mode_side_size(g.mode) then raise exception 'Your side is full.'; end if;
  insert into game_players (game_id, user_id, side, captain)
  values (p_game, auth.uid(), v_side, is_crew_captain(c) and not exists(select 1 from game_players gp where gp.game_id = p_game and gp.side = v_side and gp.captain));
end $$;

-- ───────── venue check-in ─────────
create or replace function public.event_code(p_t uuid) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if not can_run_event(p_t) then raise exception 'Only the organiser can see the check-in code.'; end if;
  return (select checkin_code from tournament_private where tournament_id = p_t);
end $$;

create or replace function public.event_check_in(p_slug text, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare t tournaments; r tournament_roster;
begin
  select * into t from tournaments where slug = lower(p_slug);
  if not found then raise exception 'Event not found.'; end if;
  if upper(trim(p_code)) is distinct from (select checkin_code from tournament_private where tournament_id = t.id) then
    raise exception 'That check-in code isn''t right. Scan the QR at the venue.'; end if;
  if now() < t.kickoff_at - interval '3 hours' or now() > t.kickoff_at + interval '10 hours' then
    raise exception 'Check-in opens 3 hours before kickoff.'; end if;
  select * into r from tournament_roster where tournament_id = t.id and user_id = auth.uid();
  if not found then raise exception 'You''re not on a roster for this event.'; end if;
  if r.waiver_accepted_at is null then raise exception 'Accept the waiver first.'; end if;
  update tournament_roster set checked_in_at = coalesce(checked_in_at, now()) where tournament_id = t.id and user_id = auth.uid();
  update game_players gp set checked_in_at = coalesce(gp.checked_in_at, now())
  from games g where g.id = gp.game_id and g.tournament_id = t.id and gp.user_id = auth.uid() and g.status in ('scheduled','awaiting');
  return (select name from crews where id = r.crew_id);
end $$;

create or replace function public.staff_mark_prize_paid(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  update tournaments set prize_paid_at = now() where id = p_t and status = 'finished' and prize_paid_at is null;
  if not found then raise exception 'Only a finished event can be marked paid, once.'; end if;
end $$;

-- ───────── public page (signed out too): crews only, never player names ─────────
create or replace function public.public_event(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'slug', t.slug, 'prize', t.prize, 'description', t.description, 'format', t.format,
    'structure', t.structure, 'size', t.size, 'status', t.status, 'kickoff_at', t.kickoff_at, 'closes_at', t.registration_closes_at,
    'min_age', t.min_age, 'venue', jsonb_build_object('name', c.name, 'note', t.venue_note, 'lat', c.lat, 'lng', c.lng),
    'winner', (select jsonb_build_object('name', w.name, 'tag', w.tag) from crews w where w.id = t.winner_crew),
    'crews', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'tag', x.tag, 'group', e.group_name,
               'players', (select count(*) from tournament_roster r where r.tournament_id = t.id and r.crew_id = e.crew_id and r.waiver_accepted_at is not null))
               order by e.created_at) from tournament_entries e join crews x on x.id = e.crew_id where e.tournament_id = t.id), '[]'),
    'games', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'stage', g.stage, 'group', g.group_name, 'round', g.round, 'slot', g.slot,
               'starts_at', g.starts_at, 'status', g.status, 'home_score', g.home_score, 'away_score', g.away_score, 'tiebreak', g.tiebreak,
               'home', (select jsonb_build_object('name', h.name, 'tag', h.tag) from crews h where h.id = g.home_crew),
               'away', (select jsonb_build_object('name', a.name, 'tag', a.tag) from crews a where a.id = g.away_crew))
               order by g.round, g.starts_at, g.slot) from games g where g.tournament_id = t.id), '[]'),
    'standings', coalesce((select jsonb_agg(to_jsonb(s)) from event_standings(t.id) s), '[]'))
  from tournaments t left join courts c on c.id = t.court_id
  where t.slug = lower(p_slug) and t.official
$$;

revoke all on function public.public_event(text) from public;
grant execute on function public.public_event(text) to anon, authenticated;
revoke execute on function public._register_roster(uuid, uuid, uuid[]) from public, anon, authenticated;
revoke execute on function public._seat(uuid) from public, anon, authenticated;
revoke execute on function public._advance_event(uuid) from public, anon, authenticated;
revoke execute on function public.age_on(uuid, date) from public, anon, authenticated;
revoke execute on function public.event_standings(uuid) from public, anon;
grant execute on function public.event_standings(uuid) to authenticated;
revoke execute on function public.staff_create_event(text,text,text,uuid,timestamptz,timestamptz,text,text,text,int,int,text,boolean) from public, anon;
grant execute on function public.staff_create_event(text,text,text,uuid,timestamptz,timestamptz,text,text,text,int,int,text,boolean) to authenticated;
revoke execute on function public.register_crew(uuid, uuid[]) from public, anon;
grant execute on function public.register_crew(uuid, uuid[]) to authenticated;
revoke execute on function public.staff_register_crew(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.staff_register_crew(uuid, uuid, uuid[]) to authenticated;
revoke execute on function public.withdraw_crew(uuid) from public, anon;
grant execute on function public.withdraw_crew(uuid) to authenticated;
revoke execute on function public.accept_waiver(uuid) from public, anon;
grant execute on function public.accept_waiver(uuid) to authenticated;
revoke execute on function public.start_event(uuid) from public, anon;
grant execute on function public.start_event(uuid) to authenticated;
revoke execute on function public.event_code(uuid) from public, anon;
grant execute on function public.event_code(uuid) to authenticated;
revoke execute on function public.event_check_in(text, text) from public, anon;
grant execute on function public.event_check_in(text, text) to authenticated;
revoke execute on function public.staff_mark_prize_paid(uuid) from public, anon;
grant execute on function public.staff_mark_prize_paid(uuid) to authenticated;
revoke execute on function public.can_run_event(uuid) from public, anon;
grant execute on function public.can_run_event(uuid) to authenticated;
revoke execute on function public.needs_winner(public.games) from public, anon;
grant execute on function public.needs_winner(public.games) to authenticated;
alter function public.needs_winner(public.games) set search_path = public;
