-- Venze rules engine. Every action that changes points, levels or results goes through these functions.
-- Errors are raised with a plain-language message the app shows as-is.

create or replace function public.notify(u uuid, k text, t text, b text default null, l text default null) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link) values (u, k, t, b, l)
$$;

-- ───────────────────────── onboarding ─────────────────────────

create or replace function public.complete_onboarding(
  p_handle text, p_display_name text, p_position text, p_foot text, p_area text, p_birth_date date
) returns void language plpgsql security definer set search_path = public as $$
declare age int; h text := lower(trim(p_handle));
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_birth_date is null or p_birth_date > current_date then raise exception 'Enter your date of birth.'; end if;
  age := extract(year from age(current_date, p_birth_date));
  if age < 13 then raise exception 'You need to be 13 or older to use Venze.'; end if;
  if age > 100 then raise exception 'Check your date of birth.'; end if;
  if h !~ '^[a-z0-9_.]{3,20}$' then raise exception 'Your username can use 3–20 letters, numbers, dots and underscores.'; end if;
  if exists(select 1 from profiles where handle = h and id <> auth.uid()) then raise exception 'That username is taken.'; end if;
  insert into profiles (id, handle, display_name, position, foot, area, is_minor)
  values (auth.uid(), h, trim(p_display_name), p_position, p_foot, nullif(trim(p_area), ''), age < 16)
  on conflict (id) do update set handle = excluded.handle, display_name = excluded.display_name,
    position = excluded.position, foot = excluded.foot, area = excluded.area, is_minor = excluded.is_minor;
  insert into profiles_private (id, birth_date) values (auth.uid(), p_birth_date)
  on conflict (id) do update set birth_date = excluded.birth_date;
  insert into player_stats (user_id) values (auth.uid()) on conflict do nothing;
end $$;

-- users can edit their own profile, never the protected fields
create or replace function public.guard_profile() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    if new.id <> old.id or new.is_minor <> old.is_minor or new.handle <> old.handle or new.created_at <> old.created_at then
      raise exception 'That can''t be changed here.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles for each row execute function public.guard_profile();

-- ───────────────────────── points and levels ─────────────────────────

create or replace function public.award(u uuid, amt int, k text, g uuid default null, s uuid default null, n text default null)
returns void language plpgsql security definer set search_path = public as $$
declare old_level int; new_points int; new_level int; was_plat boolean; old_tier text; new_tier text;
begin
  if amt = 0 then return; end if;
  insert into points_ledger (user_id, amount, kind, game_id, submission_id, note) values (u, amt, k, g, s, n);
  select level, platinum into old_level, was_plat from player_stats where user_id = u for update;
  update player_stats set points = greatest(points + amt, 0), updated_at = now() where user_id = u returning points into new_points;
  new_level := level_for_points(new_points);
  update player_stats set level = new_level where user_id = u;
  if new_level > old_level then
    old_tier := tier_for(old_level, was_plat); new_tier := tier_for(new_level, was_plat);
    perform notify(u, 'level_up', 'Level ' || new_level || '!',
      case when new_tier <> old_tier then 'You reached the ' || initcap(new_tier) || ' tier. New modes unlocked.' else 'Keep going.' end,
      '/levelup?l=' || new_level);
  end if;
  if not was_plat and new_points >= platinum_points() then
    insert into platinum_invites (user_id) values (u) on conflict do nothing;
    perform notify(u, 'platinum', 'You''re invited to The League', 'You reached LVL 100 and scored 750 more. Platinum is open.', '/league/invite');
  end if;
end $$;

create or replace function public.redeem_participation() returns int
language plpgsql security definer set search_path = public as $$
declare n int; groups int; ids uuid[];
begin
  select count(*) into n from participation_bank where user_id = auth.uid() and redeemed_at is null;
  groups := n / 3;
  if groups = 0 then raise exception 'Play % more game(s) to redeem your participation points.', 3 - n; end if;
  select array_agg(game_id) into ids from (
    select game_id from participation_bank where user_id = auth.uid() and redeemed_at is null
    order by created_at limit groups * 3) x;
  update participation_bank set redeemed_at = now() where user_id = auth.uid() and game_id = any(ids);
  perform award(auth.uid(), 75 * groups, 'participation', null, null, groups * 3 || ' games played');
  return 75 * groups;
end $$;

create or replace function public.accept_platinum() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from platinum_invites where user_id = auth.uid()) then raise exception 'You don''t have an invitation yet.'; end if;
  update platinum_invites set accepted_at = now() where user_id = auth.uid() and accepted_at is null;
  update player_stats set platinum = true, updated_at = now() where user_id = auth.uid();
end $$;

create or replace function public.staff_invite_platinum(u uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  insert into platinum_invites (user_id, invited_by) values (u, auth.uid()) on conflict do nothing;
  perform notify(u, 'platinum', 'You''re invited to The League', 'Venze invited you to Platinum.', '/league/invite');
end $$;

create or replace function public.staff_set_verified(u uuid, v boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  update player_stats set verified = v where user_id = u;
end $$;

-- ───────────────────────── courts ─────────────────────────

create or replace function public.add_court(p_name text, p_lat double precision, p_lng double precision, p_surface text, p_lit boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare z uuid; c uuid;
begin
  if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Finish your profile first.'; end if;
  if exists(select 1 from courts where distance_m(lat, lng, p_lat, p_lng) < 60) then raise exception 'There''s already a court here.'; end if;
  if (select count(*) from courts where added_by = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'You can add 5 courts a day.'; end if;
  select id into z from zones where distance_m(lat, lng, p_lat, p_lng) <= radius_m order by distance_m(lat, lng, p_lat, p_lng) limit 1;
  if z is null then
    insert into zones (name, lat, lng) values (trim(p_name), p_lat, p_lng) returning id into z;
  end if;
  insert into courts (name, lat, lng, surface, lit, zone_id, added_by) values (trim(p_name), p_lat, p_lng, coalesce(p_surface, 'turf'), coalesce(p_lit, false), z, auth.uid())
  returning id into c;
  return c;
end $$;

create or replace function public.nearby_courts(p_lat double precision, p_lng double precision, p_km double precision default 15)
returns table (id uuid, name text, lat double precision, lng double precision, surface text, lit boolean, zone_id uuid, distance_m double precision, upcoming int)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.lat, c.lng, c.surface, c.lit, c.zone_id, distance_m(c.lat, c.lng, p_lat, p_lng) d,
    (select count(*)::int from games g where g.court_id = c.id and g.status = 'scheduled' and g.starts_at > now() - interval '2 hours')
  from courts c where distance_m(c.lat, c.lng, p_lat, p_lng) <= p_km * 1000
  order by d limit 200
$$;

-- ───────────────────────── games ─────────────────────────

create or replace function public.side_count(g uuid, s text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from game_players where game_id = g and side = s
$$;

create or replace function public.create_game(
  p_mode text, p_ranked boolean, p_court uuid, p_starts_at timestamptz, p_duration int,
  p_level_min int, p_level_max int, p_home_crew uuid default null, p_away_crew uuid default null, p_notes text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare lvl int := my_level(); fp int; g uuid; need int := mode_min_level(p_mode);
begin
  if lvl < 0 then raise exception 'Finish your profile first.'; end if;
  if need is null then raise exception 'Unknown mode.'; end if;
  if lvl < need then raise exception '% unlocks at %.', initcap(replace(p_mode, '_', ' ')),
     case when need >= 1000 then 'Platinum' else 'LVL ' || need end; end if;
  if p_mode in ('championship','championship_pro','state','national','league') then
    raise exception 'Championship games are made from a championship bracket.'; end if;
  select fair_play into fp from player_stats where user_id = auth.uid();
  if p_ranked and fp < 60 then raise exception 'Your fair-play score is too low for ranked games right now.'; end if;
  if p_starts_at < now() - interval '10 minutes' or p_starts_at > now() + interval '30 days' then
    raise exception 'Pick a time in the next 30 days.'; end if;
  if (select count(*) from games where created_by = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You can create 10 games a day.'; end if;
  if p_home_crew is not null and p_home_crew is distinct from my_crew() then raise exception 'You can only host for your own crew.'; end if;
  if p_home_crew is not null and p_home_crew = p_away_crew then raise exception 'A crew can''t play itself.'; end if;
  insert into games (mode, ranked, court_id, starts_at, duration_min, level_min, level_max, home_crew, away_crew, notes, created_by)
  values (p_mode, case when p_mode = 'training' then false else coalesce(p_ranked, true) end, p_court, p_starts_at,
          coalesce(p_duration, 60), greatest(coalesce(p_level_min, 0), 0), least(coalesce(p_level_max, 100), 100),
          p_home_crew, p_away_crew, nullif(trim(p_notes), ''), auth.uid())
  returning id into g;
  insert into game_players (game_id, user_id, side, captain) values (g, auth.uid(), 'home', true);
  if p_away_crew is not null then
    perform notify(m.user_id, 'challenge', (select name from crews where id = p_home_crew) || ' challenged your crew',
      initcap(replace(p_mode, '_', ' ')) || ' · ' || to_char(p_starts_at at time zone 'UTC', 'Dy DD Mon HH24:MI') || ' UTC', '/games/' || g)
    from crew_members m where m.crew_id = p_away_crew and m.role = 'captain';
  end if;
  return g;
end $$;

create or replace function public.join_game(p_game uuid, p_side text) returns void
language plpgsql security definer set search_path = public as $$
declare g games; lvl int := my_level(); cap boolean := false; fp int;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Game not found.'; end if;
  if lvl < 0 then raise exception 'Finish your profile first.'; end if;
  if g.status <> 'scheduled' or g.starts_at + make_interval(mins => g.duration_min) < now() then raise exception 'This game is closed.'; end if;
  if exists(select 1 from game_players where game_id = p_game and user_id = auth.uid()) then raise exception 'You''re already in.'; end if;
  if exists(select 1 from game_players gp where gp.game_id = p_game and blocked_between(gp.user_id, auth.uid())) then
    raise exception 'You can''t join this game.'; end if;
  if p_side = 'scorekeeper' then
    if g.mode = 'training' or not g.ranked then raise exception 'Only ranked games need a scorekeeper.'; end if;
    if exists(select 1 from game_players where game_id = p_game and side = 'scorekeeper') then raise exception 'This game already has a scorekeeper.'; end if;
    if my_crew() is not null and my_crew() in (g.home_crew, g.away_crew) then raise exception 'A scorekeeper can''t be from either crew.'; end if;
    if g.mode in ('championship_pro','state','national','league') and not (select verified from player_stats where user_id = auth.uid()) then
      raise exception 'This game needs a verified scorekeeper.'; end if;
    insert into game_players (game_id, user_id, side) values (p_game, auth.uid(), 'scorekeeper');
    return;
  end if;
  if p_side not in ('home','away') then raise exception 'Pick a side.'; end if;
  if g.mode = 'training' and p_side = 'away' then p_side := 'home'; end if;
  if lvl < mode_min_level(g.mode) then raise exception 'This mode unlocks at LVL %.', mode_min_level(g.mode); end if;
  if lvl < 1000 and (lvl < g.level_min or lvl > g.level_max) then raise exception 'This game is for LVL %–%.', g.level_min, g.level_max; end if;
  select fair_play into fp from player_stats where user_id = auth.uid();
  if g.ranked and fp < 60 then raise exception 'Your fair-play score is too low for ranked games right now.'; end if;
  if p_side = 'home' and g.home_crew is not null and my_crew() is distinct from g.home_crew then raise exception 'That side is for % players.', (select name from crews where id = g.home_crew); end if;
  if p_side = 'away' and g.away_crew is not null and my_crew() is distinct from g.away_crew then raise exception 'That side is for % players.', (select name from crews where id = g.away_crew); end if;
  if side_count(p_game, p_side) >= mode_side_size(g.mode) then raise exception 'That side is full.'; end if;
  if p_side = 'away' and not exists(select 1 from game_players where game_id = p_game and side = 'away' and captain) then cap := true; end if;
  insert into game_players (game_id, user_id, side, captain) values (p_game, auth.uid(), p_side, cap);
  if cap then perform notify(g.created_by, 'game', 'Your game has an opponent', 'A captain joined the away side.', '/games/' || p_game); end if;
end $$;

create or replace function public.leave_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gp game_players; g games; nxt uuid;
begin
  select * into g from games where id = p_game;
  select * into gp from game_players where game_id = p_game and user_id = auth.uid();
  if not found then return; end if;
  if g.status <> 'scheduled' or gp.checked_in_at is not null then raise exception 'You can''t leave after checking in.'; end if;
  delete from game_players where game_id = p_game and user_id = auth.uid();
  if gp.captain then
    select user_id into nxt from game_players where game_id = p_game and side = gp.side order by joined_at limit 1;
    if nxt is not null then update game_players set captain = true where game_id = p_game and user_id = nxt;
    elsif gp.side = 'home' and g.tournament_id is null then update games set status = 'cancelled' where id = p_game; end if;
  end if;
end $$;

create or replace function public.cancel_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from games where id = p_game and created_by = auth.uid() and status = 'scheduled' and tournament_id is null) then
    raise exception 'Only the host can cancel a game before it''s played.'; end if;
  if exists(select 1 from game_players where game_id = p_game and checked_in_at is not null) then raise exception 'Players already checked in.'; end if;
  update games set status = 'cancelled' where id = p_game;
  perform notify(user_id, 'game', 'A game was cancelled', null, '/games/' || p_game) from game_players where game_id = p_game and user_id <> auth.uid();
end $$;

-- check-in: the phone sends its position once; only the distance is kept
create or replace function public.check_in(p_game uuid, p_lat double precision, p_lng double precision) returns int
language plpgsql security definer set search_path = public as $$
declare g games; c courts; d int;
begin
  select * into g from games where id = p_game;
  if not found then raise exception 'Game not found.'; end if;
  if not exists(select 1 from game_players where game_id = p_game and user_id = auth.uid()) then raise exception 'Join the game first.'; end if;
  if g.status not in ('scheduled','awaiting') then raise exception 'This game is closed.'; end if;
  if now() < g.starts_at - interval '30 minutes' then raise exception 'Check-in opens 30 minutes before kick-off.'; end if;
  if now() > g.starts_at + make_interval(mins => g.duration_min) then raise exception 'Check-in has closed.'; end if;
  select * into c from courts where id = g.court_id;
  d := round(distance_m(c.lat, c.lng, p_lat, p_lng));
  if d > 250 then raise exception 'You''re % m from the court. Check in when you get there.', d; end if;
  update game_players set checked_in_at = coalesce(checked_in_at, now()), check_in_distance_m = d where game_id = p_game and user_id = auth.uid();
  return d;
end $$;

create or replace function public.game_result(g games) returns text language sql immutable as $$
  select case when g.home_score > g.away_score then 'home' when g.away_score > g.home_score then 'away'
              when g.tiebreak is not null then g.tiebreak else 'draw' end
$$;

-- pay out a confirmed game (runs once)
create or replace function public.settle_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; r text; p record; ok boolean; hrs numeric; farmed int; opp uuid; me_crew uuid; nh int; na int; nxt uuid; win_crew uuid;
begin
  select * into g from games where id = p_game for update;
  if g.settled_at is not null then return; end if;
  update games set settled_at = now() where id = p_game;

  if g.mode = 'training' then
    if (select count(*) from game_players where game_id = p_game and checked_in_at is not null) < 2 then return; end if;
    for p in select * from game_players where game_id = p_game and checked_in_at is not null loop
      -- whole hours, with 5 minutes' grace for a late check-in, at most 2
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
      update player_stats set fair_play = greatest(fair_play - 5, 0) where user_id = p.user_id;  -- no-show
      continue;
    end if;
    update player_stats set games = games + 1,
      wins = wins + (r = p.side)::int, losses = losses + (r <> p.side and r <> 'draw')::int, draws = draws + (r = 'draw')::int
      where user_id = p.user_id;
    if not ok then continue; end if;
    -- anti-farming: 3+ results against the same crew in 7 days stop paying
    opp := case when p.side = 'home' then g.away_crew else g.home_crew end;
    farmed := 0;
    if opp is not null then
      select count(*) into farmed from games x join game_players y on y.game_id = x.id and y.user_id = p.user_id
      where x.id <> p_game and x.status = 'confirmed' and x.settled_at > now() - interval '7 days'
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

  -- tournament: winner moves on
  if g.tournament_id is not null then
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

create or replace function public.confirm_game(p_game uuid, h int, a int, tb text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update games set status = 'confirmed', home_score = h, away_score = a, tiebreak = case when h = a then tb end where id = p_game;
  perform settle_game(p_game);
  perform notify(user_id, 'result', 'Result confirmed: ' || h || '–' || a, 'Points are in.', '/games/' || p_game)
  from game_players where game_id = p_game;
end $$;

create or replace function public.report_score(p_game uuid, p_home int, p_away int, p_tiebreak text default null) returns text
language plpgsql security definer set search_path = public as $$
declare g games; me game_players; v_role text; rh score_reports; ra score_reports; rs score_reports; n int;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Game not found.'; end if;
  if g.mode = 'training' then raise exception 'Training has no score. Points land when the session ends.'; end if;
  if g.status not in ('scheduled','awaiting') then raise exception 'This result is already %.', g.status; end if;
  if now() < g.starts_at + interval '10 minutes' then raise exception 'You can report the score after kick-off.'; end if;
  select * into me from game_players where game_id = p_game and user_id = auth.uid();
  if not found or me.checked_in_at is null then raise exception 'Only checked-in captains or the scorekeeper can report the score.'; end if;
  if me.side = 'scorekeeper' then v_role := 'scorekeeper'; elsif me.captain then v_role := me.side;
  else raise exception 'Only captains or the scorekeeper can report the score.'; end if;
  if p_home < 0 or p_away < 0 or p_home > 99 or p_away > 99 then raise exception 'Check the score.'; end if;
  if p_home = p_away and g.tournament_id is not null and p_tiebreak is null then raise exception 'A championship game needs a winner. Add who won on penalties.'; end if;

  insert into score_reports (game_id, reporter, role, home_score, away_score, tiebreak)
  values (p_game, auth.uid(), v_role, p_home, p_away, case when p_home = p_away then p_tiebreak end)
  on conflict on constraint score_reports_pkey do update set home_score = excluded.home_score, away_score = excluded.away_score, tiebreak = excluded.tiebreak, created_at = now();

  select * into rh from score_reports where game_id = p_game and score_reports.role = 'home';
  select * into ra from score_reports where game_id = p_game and score_reports.role = 'away';
  select * into rs from score_reports where game_id = p_game and score_reports.role = 'scorekeeper';

  -- both captains agree, or one captain and the neutral scorekeeper agree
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

create or replace function public.dispute_game(p_game uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare g games;
begin
  select * into g from games where id = p_game for update;
  if not exists(select 1 from game_players where game_id = p_game and user_id = auth.uid() and (captain or side = 'scorekeeper')) then
    raise exception 'Only captains or the scorekeeper can dispute.'; end if;
  if g.status <> 'awaiting' then raise exception 'You can dispute while the result is waiting for confirmation.'; end if;
  update games set status = 'disputed' where id = p_game;
  insert into disputes (game_id, raised_by, reason) values (p_game, auth.uid(), p_reason);
  perform notify(user_id, 'dispute', 'The result was disputed', p_reason, '/games/' || p_game)
  from game_players where game_id = p_game and user_id <> auth.uid() and (captain or side = 'scorekeeper');
end $$;

-- staff (or, later, 3 verified reviewers) settle a dispute; whoever reported falsely loses fair play
create or replace function public.resolve_dispute(p_game uuid, h int, a int, tb text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  if (select status from games where id = p_game) <> 'disputed' then raise exception 'This game isn''t disputed.'; end if;
  update player_stats s set fair_play = greatest(fair_play - 10, 0)
  from score_reports r where r.game_id = p_game and s.user_id = r.reporter and (r.home_score, r.away_score) <> (h, a);
  update disputes set resolved_at = now() where game_id = p_game and resolved_at is null;
  perform confirm_game(p_game, h, a, tb);
end $$;

-- run every few minutes: auto-confirm after 2 hours, close training, expire empty games
create or replace function public.finalize_due() returns int
language plpgsql security definer set search_path = public as $$
declare g record; r score_reports; n int := 0;
begin
  for g in select * from games where status = 'awaiting' and first_report_at < now() - interval '2 hours' loop
    select * into r from score_reports where game_id = g.id order by created_at limit 1;
    perform confirm_game(g.id, r.home_score, r.away_score, r.tiebreak); n := n + 1;
  end loop;
  for g in select * from games where status = 'scheduled' and mode = 'training' and starts_at + make_interval(mins => duration_min) < now() loop
    update games set status = 'confirmed' where id = g.id;
    perform settle_game(g.id); n := n + 1;
  end loop;
  update games set status = 'expired' where status = 'scheduled' and mode <> 'training'
    and starts_at + make_interval(mins => duration_min) + interval '3 hours' < now();
  return n;
end $$;

-- ───────────────────────── crews ─────────────────────────

create or replace function public.create_crew(p_name text, p_tag text, p_area text, p_open boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid; minor boolean;
begin
  select is_minor into minor from profiles where id = auth.uid();
  if minor is null then raise exception 'Finish your profile first.'; end if;
  if my_crew() is not null then raise exception 'Leave your crew before starting a new one.'; end if;
  if exists(select 1 from crews where lower(name) = lower(trim(p_name))) then raise exception 'That crew name is taken.'; end if;
  insert into crews (name, tag, area, open, youth, created_by) values (trim(p_name), upper(trim(p_tag)), nullif(trim(p_area), ''), coalesce(p_open, true), minor, auth.uid())
  returning id into c;
  insert into crew_members (crew_id, user_id, role) values (c, auth.uid(), 'captain');
  return c;
end $$;

-- youth crews take only under-16 players, adult crews only 16+, so adults and minors never share a crew chat
create or replace function public.request_crew(p_crew uuid) returns text
language plpgsql security definer set search_path = public as $$
declare cr crews; minor boolean;
begin
  select * into cr from crews where id = p_crew;
  if not found then raise exception 'Crew not found.'; end if;
  select is_minor into minor from profiles where id = auth.uid();
  if minor is null then raise exception 'Finish your profile first.'; end if;
  if my_crew() is not null then raise exception 'You''re already in a crew.'; end if;
  if cr.youth <> minor then raise exception '%', case when cr.youth then 'This is a youth crew (under 16).' else 'This crew is for players 16 and older.' end; end if;
  if (select count(*) from crew_members where crew_id = p_crew) >= 30 then raise exception 'This crew is full.'; end if;
  insert into crew_requests (crew_id, user_id) values (p_crew, auth.uid()) on conflict do nothing;
  perform notify(m.user_id, 'crew', (select display_name from profiles where id = auth.uid()) || ' wants to join ' || cr.name, null, '/crews/' || p_crew)
  from crew_members m where m.crew_id = p_crew and m.role = 'captain';
  return 'requested';
end $$;

create or replace function public.answer_crew_request(p_crew uuid, p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_crew_captain(p_crew) then raise exception 'Only a captain can do this.'; end if;
  if not exists(select 1 from crew_requests where crew_id = p_crew and user_id = p_user) then raise exception 'That request is gone.'; end if;
  delete from crew_requests where crew_id = p_crew and user_id = p_user;
  if p_accept then
    if exists(select 1 from crew_members where user_id = p_user) then raise exception 'They joined another crew.'; end if;
    insert into crew_members (crew_id, user_id) values (p_crew, p_user);
    perform notify(p_user, 'crew', 'You''re in ' || (select name from crews where id = p_crew), null, '/crew');
  end if;
end $$;

create or replace function public.leave_crew() returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := my_crew(); nxt uuid;
begin
  if c is null then return; end if;
  delete from crew_members where crew_id = c and user_id = auth.uid();
  if not exists(select 1 from crew_members where crew_id = c and role = 'captain') then
    select user_id into nxt from crew_members where crew_id = c order by joined_at limit 1;
    if nxt is not null then update crew_members set role = 'captain' where crew_id = c and user_id = nxt; end if;
  end if;
end $$;

create or replace function public.set_crew_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_crew_captain(my_crew()) then raise exception 'Only a captain can do this.'; end if;
  if p_role = 'remove' then
    if p_user = auth.uid() then raise exception 'Use Leave crew.'; end if;
    delete from crew_members where crew_id = my_crew() and user_id = p_user; return;
  end if;
  update crew_members set role = p_role where crew_id = my_crew() and user_id = p_user;
end $$;

-- zone control: share of confirmed ranked wins at the zone's courts in the last 30 days
create or replace view public.zone_control with (security_invoker = true) as
  with w as (
    select c.zone_id, case when game_result(g) = 'home' then g.home_crew when game_result(g) = 'away' then g.away_crew end crew_id
    from games g join courts c on c.id = g.court_id
    where g.status = 'confirmed' and g.ranked and g.settled_at > now() - interval '30 days'
  )
  select zone_id, crew_id, count(*)::int wins,
    round(100.0 * count(*) / sum(count(*)) over (partition by zone_id))::int share
  from w where crew_id is not null group by zone_id, crew_id;

-- ───────────────────────── championships ─────────────────────────

create or replace function public.create_tournament(p_name text, p_mode text, p_format text, p_size int, p_court uuid, p_starts_on date)
returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid; need int := mode_min_level(p_mode);
begin
  if p_mode not in ('championship','championship_pro','state','national','league') then raise exception 'Pick a championship type.'; end if;
  if p_mode in ('state','national','league') and not is_staff() then raise exception 'State, National and League events are run by Venze.'; end if;
  if my_level() < need then raise exception 'This unlocks at LVL %.', need; end if;
  if not is_crew_captain(my_crew()) and not is_staff() then raise exception 'Only a crew captain can start a championship.'; end if;
  if p_starts_on < current_date then raise exception 'Pick a date from today.'; end if;
  insert into tournaments (name, mode, format, size, court_id, starts_on, created_by) values (trim(p_name), p_mode, p_format, p_size, p_court, p_starts_on, auth.uid())
  returning id into t;
  return t;
end $$;

create or replace function public.enter_tournament(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments; c uuid := my_crew(); low int;
begin
  select * into t from tournaments where id = p_t for update;
  if t.status <> 'registration' then raise exception 'Registration is closed.'; end if;
  if c is null or not is_crew_captain(c) then raise exception 'Your crew captain enters the crew.'; end if;
  select min(case when s.platinum then 1000 else s.level end) into low
  from crew_members m join player_stats s on s.user_id = m.user_id where m.crew_id = c;
  if (select count(*) from crew_members where crew_id = c) < mode_side_size(t.format) then
    raise exception 'Your crew needs at least % players for %.', mode_side_size(t.format), t.format; end if;
  if mode_min_level(t.mode) > 0 and low < mode_min_level(t.mode) then raise exception 'Everyone in your crew needs LVL % for this.', mode_min_level(t.mode); end if;
  if (select count(*) from tournament_entries where tournament_id = p_t) >= t.size then raise exception 'This championship is full.'; end if;
  insert into tournament_entries (tournament_id, crew_id) values (p_t, c) on conflict do nothing;
end $$;

-- a full bracket: round 1 from the entries, later rounds filled as winners come in
create or replace function public.start_tournament(p_t uuid, p_first_kickoff timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments; crews uuid[]; rounds int; r int; s int; games_in_round int;
begin
  select * into t from tournaments where id = p_t for update;
  if t.created_by <> auth.uid() and not is_staff() then raise exception 'Only the organiser can start it.'; end if;
  if t.status <> 'registration' then raise exception 'Already started.'; end if;
  select array_agg(crew_id order by random()) into crews from tournament_entries where tournament_id = p_t;
  if coalesce(array_length(crews, 1), 0) <> t.size then raise exception 'You need % crews to start (you have %).', t.size, coalesce(array_length(crews, 1), 0); end if;
  rounds := round(log(2, t.size));
  for r in 1..rounds loop
    games_in_round := t.size / power(2, r)::int;
    for s in 1..games_in_round loop
      insert into games (mode, ranked, court_id, starts_at, duration_min, home_crew, away_crew, tournament_id, round, slot, created_by)
      values (t.format, true, t.court_id, p_first_kickoff + make_interval(hours => (r - 1) * 2 + (s - 1)), 60,
              case when r = 1 then crews[2 * s - 1] end, case when r = 1 then crews[2 * s] end, p_t, r, s, auth.uid());
    end loop;
  end loop;
  update tournaments set status = 'bracket' where id = p_t;
end $$;

-- in a crew game the crew captain captains that side
create or replace function public.join_crew_side(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; v_side text; c uuid := my_crew();
begin
  select * into g from games where id = p_game for update;
  v_side := case when c = g.home_crew then 'home' when c = g.away_crew then 'away' end;
  if v_side is null then raise exception 'Your crew isn''t in this game.'; end if;
  if exists(select 1 from game_players where game_id = p_game and user_id = auth.uid()) then raise exception 'You''re already in.'; end if;
  if g.status <> 'scheduled' then raise exception 'This game is closed.'; end if;
  if side_count(p_game, v_side) >= mode_side_size(g.mode) then raise exception 'Your side is full.'; end if;
  insert into game_players (game_id, user_id, side, captain)
  values (p_game, auth.uid(), v_side, is_crew_captain(c) and not exists(select 1 from game_players gp where gp.game_id = p_game and gp.side = v_side and gp.captain));
end $$;

-- ───────────────────────── goals ─────────────────────────

create or replace function public.submit_goal(p_goal text, p_video_path text) returns uuid
language plpgsql security definer set search_path = public as $$
declare gl goals; s uuid; lvl int := my_level();
begin
  select * into gl from goals where id = p_goal and active;
  if not found then raise exception 'Goal not found.'; end if;
  if lvl < gl.tier_min then raise exception 'This goal unlocks at LVL %.', gl.tier_min; end if;
  if p_video_path is null or split_part(p_video_path, '/', 1) <> auth.uid()::text then raise exception 'Upload your video first.'; end if;
  if exists(select 1 from goal_submissions where user_id = auth.uid() and goal_id = p_goal and status in ('pending','approved') and not gl.level_up) then
    raise exception 'You already sent this goal.'; end if;
  if gl.level_up and exists(select 1 from goal_submissions x join goals y on y.id = x.goal_id
     where x.user_id = auth.uid() and y.level_up and x.status in ('pending','approved') and x.created_at > now() - interval '7 days') then
    raise exception 'One level goal a week. Try again next week.'; end if;
  insert into goal_submissions (goal_id, user_id, video_path) values (p_goal, auth.uid(), p_video_path) returning id into s;
  return s;
end $$;

-- reviewers: verified players, or LVL 25+, never the player, never their crewmates
create or replace function public.can_review(p_sub uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from goal_submissions x, player_stats s
    where x.id = p_sub and s.user_id = auth.uid() and x.user_id <> auth.uid() and x.status = 'pending'
      and (s.verified or s.level >= 25 or s.platinum)
      and not exists(select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id where a.user_id = auth.uid() and b.user_id = x.user_id)
  )
$$;

create or replace function public.review_goal(p_sub uuid, p_approve boolean, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare x goal_submissions; gl goals; yes int; no int; cur int; nextp int;
begin
  if not can_review(p_sub) then raise exception 'You can''t review this one.'; end if;
  insert into goal_reviews (submission_id, reviewer, approve, note) values (p_sub, auth.uid(), p_approve, nullif(trim(p_note), ''));
  select * into x from goal_submissions where id = p_sub for update;
  select * into gl from goals where id = x.goal_id;
  select count(*) filter (where approve), count(*) filter (where not approve) into yes, no from goal_reviews where submission_id = p_sub;
  if yes >= 3 then
    update goal_submissions set status = 'approved', decided_at = now() where id = p_sub;
    update player_stats set goals_done = goals_done + 1 where user_id = x.user_id;
    if gl.level_up then
      select points, level into cur, nextp from player_stats where user_id = x.user_id;
      nextp := points_for_level(least(level_for_points(cur) + 1, 100));
      perform award(x.user_id, greatest(nextp - cur, 0), 'level_goal', null, p_sub, gl.title);
    else
      perform award(x.user_id, gl.points, 'goal', null, p_sub, gl.title);
    end if;
    perform notify(x.user_id, 'goal', 'Goal approved: ' || gl.title, case when gl.level_up then '+1 level' else '+' || gl.points || ' points' end, '/goals');
    return 'approved';
  elsif no >= 2 then
    update goal_submissions set status = 'rejected', decided_at = now() where id = p_sub;
    perform notify(x.user_id, 'goal', 'Goal not approved: ' || gl.title, 'Two reviewers said no. Film it again: one take, whole body in frame.', '/goals');
    return 'rejected';
  end if;
  return 'pending';
end $$;

-- ───────────────────────── feed ─────────────────────────

create or replace function public.can_see_post(p posts) returns boolean
language sql stable security definer set search_path = public as $$
  select not p.hidden and not blocked_between(p.user_id, auth.uid()) and (
    p.user_id = auth.uid() or not p.crew_only
    or exists(select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id where a.user_id = auth.uid() and b.user_id = p.user_id)
  )
$$;

-- under-16 posts stay inside the crew
create or replace function public.guard_post() returns trigger language plpgsql as $$
begin
  if (select is_minor from public.profiles where id = new.user_id) then new.crew_only := true; end if;
  if split_part(new.media_path, '/', 1) <> new.user_id::text then raise exception 'Upload the file first.'; end if;
  return new;
end $$;
drop trigger if exists guard_post on public.posts;
create trigger guard_post before insert or update on public.posts for each row execute function public.guard_post();

create or replace function public.notify_like() returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select user_id into owner from posts where id = new.post_id;
  if owner <> new.user_id then
    perform notify(owner, 'like', (select display_name from profiles where id = new.user_id) || ' liked your clip', null, '/p/' || new.post_id);
  end if;
  return new;
end $$;
drop trigger if exists notify_like on public.likes;
create trigger notify_like after insert on public.likes for each row execute function public.notify_like();

create or replace function public.notify_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select user_id into owner from posts where id = new.post_id;
  if owner <> new.user_id then
    perform notify(owner, 'comment', (select display_name from profiles where id = new.user_id) || ' commented', left(new.body, 80), '/p/' || new.post_id);
  end if;
  return new;
end $$;
drop trigger if exists notify_comment on public.comments;
create trigger notify_comment after insert on public.comments for each row execute function public.notify_comment();

create or replace function public.notify_follow() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform notify(new.followee, 'follow', (select display_name from profiles where id = new.follower) || ' follows you', null,
                 '/u/' || (select handle from profiles where id = new.follower));
  return new;
end $$;
drop trigger if exists notify_follow on public.follows;
create trigger notify_follow after insert on public.follows for each row execute function public.notify_follow();
