-- 0017 · Rulebook v2. Tiers renamed Rookie · Street · Pro · Elite · Legend · Major, 50 levels
-- (10 per tier), points that make a year of steady play reach Legend, wins worth more in bigger formats,
-- a fair-play ladder with suspensions, free two-month seasons, and trophies (cups, season medals,
-- achievements) for the profile cabinet. Additive: existing players keep their XP.

-- ── levels: 50, ten per tier ──
create or replace function public.points_for_level(l int) returns int
language sql immutable set search_path = public as $$
  select case
    when l <= 0 then 0
    when l <= 10 then 150 * l                       -- Rookie 1–10
    when l <= 20 then 1500 + 250 * (l - 10)         -- Street 11–20
    when l <= 30 then 4000 + 350 * (l - 20)         -- Pro 21–30
    when l <= 40 then 7500 + 350 * (l - 30)         -- Elite 31–40
    else 11000 + 500 * (least(l, 50) - 40)          -- Legend 41–50
  end
$$;
create or replace function public.level_for_points(p int) returns int
language sql immutable set search_path = public as $$
  select coalesce(max(l), 0) from generate_series(0, 50) l where public.points_for_level(l) <= greatest(p, 0)
$$;
-- Major: Legend 50 and 2,000 XP more opens the invitation (or Venze invites)
create or replace function public.platinum_points() returns int language sql immutable set search_path = public as $$ select 18000 $$;
create or replace function public.tier_for(level int, platinum boolean) returns text
language sql immutable set search_path = public as $$
  select case when platinum then 'major'
    when level <= 10 then 'rookie' when level <= 20 then 'street' when level <= 30 then 'pro'
    when level <= 40 then 'elite' else 'legend' end
$$;
-- what each tier unlocks
create or replace function public.mode_min_level(m text) returns int
language sql immutable set search_path = public as $$
  select case
    when m in ('1v1','3v3','5v5','7v7','11v11','training','championship') then 0
    when m in ('penalties','freestyle') then 11          -- Street
    when m in ('championship_pro','state') then 21       -- Pro
    when m = 'national' then 31                          -- Elite
    when m = 'league' then 1000                          -- Major
    else null end
$$;
-- a win counts only with this many checked in on each side
create or replace function public.min_side_for_win(m text) returns int
language sql immutable set search_path = public as $$
  select case m when '1v1' then 1 when 'freestyle' then 1 when '3v3' then 3 when '5v5' then 4
    when 'penalties' then 4 when '7v7' then 5 when '11v11' then 8 else 4 end
$$;
-- bigger formats are harder to win
create or replace function public.win_points(m text) returns int
language sql immutable set search_path = public as $$
  select case when m in ('1v1','3v3','freestyle','penalties') then 25 when m = '5v5' then 40 else 50 end
$$;
-- reviewing challenge videos: verified, Pro or above, or Major
create or replace function public.can_review(p_sub uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from goal_submissions x, player_stats s
    where x.id = p_sub and s.user_id = auth.uid() and x.user_id <> auth.uid() and x.status = 'pending'
      and (s.verified or s.level >= 21 or s.platinum)
      and not exists(select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id where a.user_id = auth.uid() and b.user_id = x.user_id)
  )
$$;
-- video challenges unlock on the new scale (25/50/75/100 → 11/21/31/41)
update public.goals set tier_min = case tier_min when 25 then 11 when 50 then 21 when 75 then 31 when 100 then 41 else tier_min end
  where tier_min in (25, 50, 75, 100);
-- everyone keeps their XP; levels are recalculated on the new scale
update public.player_stats set level = public.level_for_points(points) where level <> public.level_for_points(points);

-- new kinds of points: organizing and the weekly streak
alter table public.points_ledger drop constraint if exists points_ledger_kind_check;
alter table public.points_ledger add constraint points_ledger_kind_check
  check (kind in ('win','draw','participation','training','scorekeeper','goal','level_goal','admin','played','mvp','organizer','streak'));

-- ── fair play: suspensions ──
alter table public.player_stats add column if not exists suspended_until timestamptz;
alter table public.player_stats add column if not exists suspensions int not null default 0;
-- under 40 reliability: 7 days out, then back at 60
create or replace function public.check_suspension(u uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select fair_play from player_stats where user_id = u) < 40 then
    update player_stats set suspended_until = now() + interval '7 days', fair_play = 60, suspensions = suspensions + 1 where user_id = u;
    perform notify(u, 'fair_play', 'Suspendido 7 días', 'Faltaste a demasiados partidos. Vuelves con 60% de confiabilidad.', '/me');
  end if;
end $$;

-- ── same group: at most 2 paid wins a week against mostly the same opponents ──
create or replace function public.same_group_capped(u uuid, p_game uuid, p_side text) returns boolean
language sql stable security definer set search_path = public as $$
  with opp as (select user_id from game_players where game_id = p_game and checked_in_at is not null and side in ('home','away') and side <> p_side)
  select (select count(*) from points_ledger l
          where l.user_id = u and l.kind = 'win' and l.created_at > now() - interval '7 days' and l.game_id is not null and l.game_id <> p_game
            and (select count(*) from game_players o join game_players me on me.game_id = o.game_id and me.user_id = u
                 where o.game_id = l.game_id and o.checked_in_at is not null and o.side in ('home','away') and o.side <> me.side
                   and o.user_id in (select user_id from opp)) * 2 >= greatest((select count(*) from opp), 1)
         ) >= 2
$$;

-- ── seasons: two months, free ──
create table if not exists public.seasons (
  id int primary key,
  name text not null,
  starts_on date not null,
  ends_on date not null,
  closed_at timestamptz
);
alter table public.seasons enable row level security;
drop policy if exists seasons_read on public.seasons;
create policy seasons_read on public.seasons for select to authenticated using (true);
insert into public.seasons (id, name, starts_on, ends_on) values
  (0, 'Pretemporada', '2026-12-01', '2026-12-31'),
  (1, 'Temporada 1', '2027-01-01', '2027-02-28'), (2, 'Temporada 2', '2027-03-01', '2027-04-30'),
  (3, 'Temporada 3', '2027-05-01', '2027-06-30'), (4, 'Temporada 4', '2027-07-01', '2027-08-31'),
  (5, 'Temporada 5', '2027-09-01', '2027-10-31'), (6, 'Temporada 6', '2027-11-01', '2027-12-31'),
  (7, 'Temporada 7', '2028-01-01', '2028-02-29'), (8, 'Temporada 8', '2028-03-01', '2028-04-30'),
  (9, 'Temporada 9', '2028-05-01', '2028-06-30'), (10, 'Temporada 10', '2028-07-01', '2028-08-31'),
  (11, 'Temporada 11', '2028-09-01', '2028-10-31'), (12, 'Temporada 12', '2028-11-01', '2028-12-31')
on conflict (id) do nothing;
create or replace function public.current_season() returns int
language sql stable set search_path = public as $$
  select id from seasons where (now() at time zone 'America/Lima')::date between starts_on and ends_on order by id limit 1
$$;

create table if not exists public.season_points (
  season_id int not null references public.seasons(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  points int not null default 0,
  primary key (season_id, user_id)
);
create index if not exists season_points_rank on public.season_points (season_id, points desc);
alter table public.season_points enable row level security;
drop policy if exists season_points_read on public.season_points;
create policy season_points_read on public.season_points for select to authenticated using (true);

-- award: as in 0002, plus the season tally and the new tier names
create or replace function public.award(u uuid, amt int, k text, g uuid default null, s uuid default null, n text default null)
returns void language plpgsql security definer set search_path = public as $$
declare old_level int; new_points int; new_level int; was_plat boolean; old_tier text; new_tier text; ss int := current_season();
begin
  if amt = 0 then return; end if;
  insert into points_ledger (user_id, amount, kind, game_id, submission_id, note) values (u, amt, k, g, s, n);
  select level, platinum into old_level, was_plat from player_stats where user_id = u for update;
  update player_stats set points = greatest(points + amt, 0), updated_at = now() where user_id = u returning points into new_points;
  new_level := level_for_points(new_points);
  update player_stats set level = new_level where user_id = u;
  if amt > 0 and ss is not null then
    insert into season_points (season_id, user_id, points) values (ss, u, amt)
    on conflict (season_id, user_id) do update set points = season_points.points + excluded.points;
  end if;
  if new_level > old_level then
    old_tier := tier_for(old_level, was_plat); new_tier := tier_for(new_level, was_plat);
    perform notify(u, 'level_up', 'Nivel ' || new_level || '!',
      case when new_tier <> old_tier then 'Llegaste a ' || initcap(new_tier) || '. Se abren nuevos formatos.' else 'Sigue así.' end,
      '/levelup?l=' || new_level);
  end if;
  if not was_plat and new_points >= platinum_points() then
    insert into platinum_invites (user_id) values (u) on conflict do nothing;
    perform notify(u, 'platinum', 'Te invitamos a Major', 'Completaste Legend y 2.000 XP más. Major está abierto.', '/league/invite');
  end if;
end $$;
revoke execute on function public.award(uuid, int, text, uuid, uuid, text) from public, anon, authenticated;

-- ── trophies: cups, season medals and achievements ──
create table if not exists public.trophies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('cup','medal','achievement')),
  code text not null,
  title text not null,
  detail text,
  season_id int references public.seasons(id),
  tournament_id uuid references public.tournaments(id) on delete set null,
  earned_at timestamptz not null default now(),
  unique (user_id, code)
);
create index if not exists trophies_user on public.trophies (user_id, earned_at desc);
alter table public.trophies enable row level security;
drop policy if exists trophies_read on public.trophies;
-- you see a player's cabinet when you can see the player (minors stay hidden)
create policy trophies_read on public.trophies for select to authenticated using (exists(select 1 from public.profiles p where p.id = trophies.user_id));

create or replace function public.give_trophy(u uuid, k text, c text, t text, d text default null, ss int default null, tid uuid default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into trophies (user_id, kind, code, title, detail, season_id, tournament_id) values (u, k, c, t, d, ss, tid) on conflict (user_id, code) do nothing;
  if found then
    perform notify(u, 'trophy', case k when 'cup' then '¡Nueva copa!' when 'medal' then '¡Nueva medalla!' else '¡Nuevo logro!' end, t, '/me');
  end if;
end $$;

create or replace function public.grant_achievements(u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare st player_stats; org int; streaks int;
begin
  select * into st from player_stats where user_id = u;
  if not found then return; end if;
  select count(*) into org from points_ledger where user_id = u and kind = 'organizer';
  select count(*) into streaks from points_ledger where user_id = u and kind = 'streak';
  if st.games >= 1 then perform give_trophy(u, 'achievement', 'ach:first-game', 'Primer partido'); end if;
  if st.games >= 10 then perform give_trophy(u, 'achievement', 'ach:games-10', '10 partidos'); end if;
  if st.games >= 50 then perform give_trophy(u, 'achievement', 'ach:games-50', '50 partidos'); end if;
  if st.games >= 100 then perform give_trophy(u, 'achievement', 'ach:games-100', '100 partidos'); end if;
  if st.games >= 250 then perform give_trophy(u, 'achievement', 'ach:games-250', '250 partidos'); end if;
  if st.wins >= 10 then perform give_trophy(u, 'achievement', 'ach:wins-10', '10 victorias'); end if;
  if st.wins >= 50 then perform give_trophy(u, 'achievement', 'ach:wins-50', '50 victorias'); end if;
  if st.mvps >= 5 then perform give_trophy(u, 'achievement', 'ach:mvp-5', '5 veces MVP'); end if;
  if st.mvps >= 25 then perform give_trophy(u, 'achievement', 'ach:mvp-25', '25 veces MVP'); end if;
  if org >= 10 then perform give_trophy(u, 'achievement', 'ach:organizer-10', 'Organizador: 10 partidos'); end if;
  if org >= 50 then perform give_trophy(u, 'achievement', 'ach:organizer-50', 'Organizador: 50 partidos'); end if;
  if streaks >= 4 then perform give_trophy(u, 'achievement', 'ach:streak-4', '4 semanas en racha'); end if;
  if st.fair_play >= 100 and st.games >= 20 then perform give_trophy(u, 'achievement', 'ach:fair-play', 'Juego limpio'); end if;
end $$;

-- a team that wins a tournament: a cup for each of its players
create or replace function public.cups_for_winners() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.winner_crew is not null and new.winner_crew is distinct from old.winner_crew then
    perform give_trophy(m.user_id, 'cup', 'cup:' || new.id, new.name, 'Campeón', null, new.id)
    from crew_members m where m.crew_id = new.winner_crew;
  end if;
  return new;
end $$;
drop trigger if exists cups_for_winners on public.tournaments;
create trigger cups_for_winners after update of winner_crew on public.tournaments for each row execute function public.cups_for_winners();

-- closing a season: medals by season XP, Élite for the top 10, a cup for the top 3 of each district
create or replace function public.close_seasons() returns int
language plpgsql security definer set search_path = public as $$
declare s seasons; n int := 0; r record;
begin
  for s in select * from seasons where closed_at is null and ends_on < (now() at time zone 'America/Lima')::date order by id loop
    for r in select sp.user_id, sp.points, rank() over (order by sp.points desc) as rk from season_points sp where sp.season_id = s.id and sp.points > 0 loop
      if r.rk <= 10 and r.points >= 300 then
        perform give_trophy(r.user_id, 'medal', 'medal:' || s.id, 'Élite · ' || s.name, 'Top 10', s.id);
      elsif r.points >= 3000 then perform give_trophy(r.user_id, 'medal', 'medal:' || s.id, 'Diamante · ' || s.name, null, s.id);
      elsif r.points >= 1800 then perform give_trophy(r.user_id, 'medal', 'medal:' || s.id, 'Oro · ' || s.name, null, s.id);
      elsif r.points >= 900 then perform give_trophy(r.user_id, 'medal', 'medal:' || s.id, 'Plata · ' || s.name, null, s.id);
      elsif r.points >= 300 then perform give_trophy(r.user_id, 'medal', 'medal:' || s.id, 'Bronce · ' || s.name, null, s.id);
      end if;
    end loop;
    for r in select x.user_id, x.area from (
        select sp.user_id, p.area, rank() over (partition by p.area order by sp.points desc) rk
        from season_points sp join profiles p on p.id = sp.user_id
        where sp.season_id = s.id and sp.points >= 300 and p.area is not null and not p.is_minor) x where x.rk <= 3 loop
      perform give_trophy(r.user_id, 'cup', 'cup:season:' || s.id || ':' || r.area, 'Top 3 ' || r.area || ' · ' || s.name, null, s.id);
    end loop;
    update seasons set closed_at = now() where id = s.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ── create / join / leave / settle / the 5-minute job, updated ──
create or replace function public.join_game(p_game uuid, p_side text) returns void
language plpgsql security definer set search_path = public as $$
declare g games; lvl int := my_level(); cap boolean := false; fp int; side_n int;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Partido no encontrado.'; end if;
  if lvl < 0 then raise exception 'Completa tu perfil primero.'; end if;
  if g.status <> 'scheduled' or g.starts_at + make_interval(mins => g.duration_min) < now() then raise exception 'Este partido ya cerró.'; end if;
  if g.tournament_id is not null then raise exception 'Es un partido de torneo: tu capitán inscribe al equipo.'; end if;
  if exists(select 1 from game_players where game_id = p_game and user_id = auth.uid()) then raise exception 'Ya estás dentro.'; end if;
  if exists(select 1 from game_players gp where gp.game_id = p_game and blocked_between(gp.user_id, auth.uid())) then raise exception 'No puedes unirte a este partido.'; end if;
  if p_side = 'scorekeeper' then raise exception 'El resultado lo votan los jugadores al final.'; end if;
  if g.mode = 'training' then p_side := 'home'; end if;
  side_n := mode_side_size(g.mode);
  if p_side = 'any' then
    if g.home_crew is not null or g.away_crew is not null then
      p_side := case when my_crew() = g.home_crew then 'home' when my_crew() = g.away_crew then 'away' else 'none' end;
      if p_side = 'none' then raise exception 'Este partido es entre dos equipos.'; end if;
    else
      p_side := case when side_count(p_game, 'away') < side_count(p_game, 'home') then 'away' else 'home' end;
      if side_count(p_game, p_side) >= side_n then p_side := case when p_side = 'home' then 'away' else 'home' end; end if;
    end if;
  end if;
  if p_side not in ('home','away') then raise exception 'Elige un lado.'; end if;
  if lvl < mode_min_level(g.mode) then raise exception 'Este formato se desbloquea en el nivel %.', mode_min_level(g.mode); end if;
  if lvl < 1000 and (lvl < g.level_min or lvl > g.level_max) then raise exception 'Este partido es para nivel % a %.', g.level_min, g.level_max; end if;
  if (select suspended_until from player_stats where user_id = auth.uid()) > now() then
    raise exception 'Estás suspendido hasta el %. Faltaste a demasiados partidos.', to_char((select suspended_until from player_stats where user_id = auth.uid()) at time zone 'America/Lima', 'DD/MM'); end if;
  select fair_play into fp from player_stats where user_id = auth.uid();
  if fp < 60 and g.ranked then raise exception 'Tu confiabilidad está bajo 60%%: por ahora solo puedes jugar partidos amistosos.'; end if;
  if p_side = 'home' and g.home_crew is not null and my_crew() is distinct from g.home_crew then raise exception 'Ese lado es para jugadores de %.', (select name from crews where id = g.home_crew); end if;
  if p_side = 'away' and g.away_crew is not null and my_crew() is distinct from g.away_crew then raise exception 'Ese lado es para jugadores de %.', (select name from crews where id = g.away_crew); end if;
  if side_count(p_game, p_side) >= side_n then raise exception 'El partido está lleno.'; end if;
  if p_side = 'away' and not exists(select 1 from game_players where game_id = p_game and side = 'away' and captain) then cap := true; end if;
  insert into game_players (game_id, user_id, side, captain) values (p_game, auth.uid(), p_side, cap);
  if side_count(p_game, 'home') + side_count(p_game, 'away') = side_n * 2 then
    perform notify(coalesce(g.carrier, g.created_by), 'game', 'Tu partido está completo', 'Ya están todos. Arma los equipos cuando quieras.', '/games/' || p_game);
  end if;
end $$;

create or replace function public.leave_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gp game_players; g games; nxt uuid;
begin
  select * into g from games where id = p_game;
  select * into gp from game_players where game_id = p_game and user_id = auth.uid();
  if not found then return; end if;
  if g.status <> 'scheduled' or gp.checked_in_at is not null then raise exception 'No puedes salir después del check-in.'; end if;
  delete from game_players where game_id = p_game and user_id = auth.uid();
  if g.starts_at - now() < interval '2 hours' and g.created_by is distinct from auth.uid() then
    update player_stats set fair_play = greatest(fair_play - 5, 0) where user_id = auth.uid();
    perform check_suspension(auth.uid());
  end if;
  if g.carrier = auth.uid() then
    update games set carrier = null where id = p_game;
    perform notify(g.created_by, 'game', 'Vuelves a llevar tu partido', 'Quien lo llevaba salió del partido.', '/games/' || p_game);
  end if;
  if gp.captain then
    select user_id into nxt from game_players where game_id = p_game and side = gp.side order by joined_at limit 1;
    if nxt is not null then update game_players set captain = true where game_id = p_game and user_id = nxt;
    elsif gp.side = 'home' and g.tournament_id is null then update games set status = 'cancelled' where id = p_game; end if;
  end if;
end $$;

-- settle_game: the new points (see the header). Tournaments and events: as before.
create or replace function public.settle_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; r text; p record; ok boolean; hrs numeric; farmed int; opp uuid; nh int; na int; nxt uuid; win_crew uuid; is_event boolean;
        n int; v_mvp uuid; v_mvp_n int;
begin
  select * into g from games where id = p_game for update;
  if g.settled_at is not null then return; end if;
  update games set settled_at = now() where id = p_game;

  if g.mode = 'training' then
    if (select count(*) from game_players where game_id = p_game and checked_in_at is not null) < 2 then return; end if;
    for p in select * from game_players where game_id = p_game and checked_in_at is not null loop
      hrs := least((extract(epoch from (g.starts_at + make_interval(mins => g.duration_min) - greatest(p.checked_in_at, g.starts_at))) + 300) / 3600, 2);
      if floor(hrs) >= 1 then perform award(p.user_id, 25 * floor(hrs)::int, 'training', p_game, null, 'Entrenamiento'); end if;
    end loop;
    return;
  end if;

  r := game_result(g);

  if g.tournament_id is null then
    select count(*) into n from game_players where game_id = p_game and checked_in_at is not null and side in ('home','away');
    select count(*) filter (where side = 'home'), count(*) filter (where side = 'away') into nh, na
      from game_players where game_id = p_game and checked_in_at is not null;
    -- a result pays only in a competitive game with enough players on both sides
    ok := g.ranked and nh >= min_side_for_win(g.mode) and na >= min_side_for_win(g.mode);
    for p in select * from game_players where game_id = p_game and side in ('home','away') loop
      if p.checked_in_at is null then
        update player_stats set fair_play = greatest(fair_play - 10, 0), no_shows = no_shows + 1 where user_id = p.user_id;
        perform check_suspension(p.user_id);
        continue;
      end if;
      update player_stats set games = games + 1,
        wins = wins + (r = p.side)::int, losses = losses + (r in ('home','away') and r <> p.side)::int, draws = draws + (r = 'draw')::int,
        fair_play = least(fair_play + 1, 100)
        where user_id = p.user_id;
      if n >= 2 then perform award(p.user_id, 30, 'played', p_game, null, 'Jugaste'); end if;
      if ok and r = p.side
         and (select count(*) from points_ledger where user_id = p.user_id and kind = 'win' and created_at > now() - interval '1 day') < 3
         and not same_group_capped(p.user_id, p_game, p.side) then
        perform award(p.user_id, win_points(g.mode), 'win', p_game, null, 'Ganaste');
      elsif ok and r = 'draw' then
        perform award(p.user_id, 15, 'draw', p_game, null, 'Empate');
      end if;
      -- weekly streak: the third game this week
      if (select count(*) from game_players gp join games x on x.id = gp.game_id
          where gp.user_id = p.user_id and gp.checked_in_at is not null and x.settled_at >= date_trunc('week', now())) >= 3
         and not exists(select 1 from points_ledger where user_id = p.user_id and kind = 'streak' and created_at >= date_trunc('week', now())) then
        perform award(p.user_id, 60, 'streak', null, null, 'Racha semanal');
      end if;
    end loop;
    -- the organizer, when 6 or more showed up and they played
    if n >= 6 and exists(select 1 from game_players where game_id = p_game and user_id = g.created_by and checked_in_at is not null) then
      perform award(g.created_by, 20, 'organizer', p_game, null, 'Organizaste');
    end if;
    -- MVP (not in duels): competitive +30, friendly +15
    if g.mode not in ('1v1','freestyle') then
      select v.mvp, count(*) into v_mvp, v_mvp_n from game_votes v where v.game_id = p_game and v.mvp is not null group by v.mvp order by count(*) desc limit 1;
      if v_mvp is not null and v_mvp_n >= 2 and not exists(
          select 1 from game_votes v where v.game_id = p_game and v.mvp is not null and v.mvp <> v_mvp group by v.mvp having count(*) = v_mvp_n) then
        update player_stats set mvps = mvps + 1 where user_id = v_mvp;
        perform award(v_mvp, case when g.ranked then 30 else 15 end, 'mvp', p_game, null, 'MVP');
        perform notify(v_mvp, 'mvp', '¡Fuiste el MVP!', case when g.ranked then 'Tus compañeros te votaron. +30 XP.' else 'Tus compañeros te votaron. +15 XP.' end, '/games/' || p_game);
      end if;
    end if;
    for p in select * from game_players where game_id = p_game and checked_in_at is not null loop
      perform grant_achievements(p.user_id);
    end loop;
    return;
  end if;

  -- official events and crew championships: as before
  select count(*) into nh from game_players where game_id = p_game and side = 'home' and checked_in_at is not null;
  select count(*) into na from game_players where game_id = p_game and side = 'away' and checked_in_at is not null;
  ok := g.ranked and nh >= mode_min_checked_in(g.mode) and na >= mode_min_checked_in(g.mode);
  for p in select * from game_players where game_id = p_game and side in ('home','away') loop
    if p.checked_in_at is null then continue; end if;
    update player_stats set games = games + 1,
      wins = wins + (r = p.side)::int, losses = losses + (r in ('home','away') and r <> p.side)::int, draws = draws + (r = 'draw')::int
      where user_id = p.user_id;
    if not ok then continue; end if;
    insert into participation_bank (user_id, game_id) values (p.user_id, p_game) on conflict do nothing;
    if r = p.side then perform award(p.user_id, 100, 'win', p_game);
    elsif r = 'draw' then perform award(p.user_id, 25, 'draw', p_game); end if;
  end loop;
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
end $$;

create or replace function public.finalize_due() returns int
language plpgsql security definer set search_path = public as $$
declare g record; r score_reports; n int := 0;
begin
  for g in select id from tournaments where entry = 'draft' and draft_state = 'live' and pick_deadline < now() loop
    perform draft_tick(g.id); n := n + 1;
  end loop;
  for g in select x.* from games x where x.tournament_id is null and x.mode <> 'training' and x.vote_asked_at is null
      and x.status in ('scheduled','awaiting') and x.starts_at + make_interval(mins => x.duration_min) - interval '5 minutes' <= now()
      and (select count(*) from game_players where game_id = x.id and checked_in_at is not null) >= 2 loop
    update games set vote_asked_at = now() where id = g.id;
    perform notify(gp.user_id, 'vote', '¿Quién ganó?', 'Vota el resultado y el MVP. Toma 3 segundos.', '/games/' || g.id)
    from game_players gp where gp.game_id = g.id and gp.checked_in_at is not null and gp.side in ('home','away');
    n := n + 1;
  end loop;
  for g in select x.* from games x where x.tournament_id is null and x.mode <> 'training' and x.settled_at is null
      and x.status in ('scheduled','awaiting','confirmed') and x.starts_at + make_interval(mins => x.duration_min) + interval '3 hours' < now() loop
    if (select count(*) from game_players where game_id = g.id and checked_in_at is not null) >= 2 then
      if g.winner is null then update games set status = 'played' where id = g.id; end if;
      perform settle_game(g.id); n := n + 1;
    else
      update games set status = 'expired' where id = g.id;
    end if;
  end loop;
  for g in select * from games where status = 'awaiting' and tournament_id is not null and first_report_at < now() - interval '2 hours' loop
    select * into r from score_reports where game_id = g.id order by created_at limit 1;
    perform confirm_game(g.id, r.home_score, r.away_score, r.tiebreak); n := n + 1;
  end loop;
  for g in select * from games where status = 'scheduled' and mode = 'training' and starts_at + make_interval(mins => duration_min) < now() loop
    update games set status = 'confirmed' where id = g.id;
    perform settle_game(g.id); n := n + 1;
  end loop;
  update games set status = 'expired' where status = 'scheduled' and tournament_id is not null
    and starts_at + make_interval(mins => duration_min) + interval '3 hours' < now();
  n := n + close_seasons();
  return n;
end $$;

revoke execute on function public.check_suspension(uuid) from public, anon, authenticated;
revoke execute on function public.same_group_capped(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.give_trophy(uuid, text, text, text, text, int, uuid) from public, anon, authenticated;
revoke execute on function public.grant_achievements(uuid) from public, anon, authenticated;
revoke execute on function public.close_seasons() from public, anon, authenticated;
revoke execute on function public.cups_for_winners() from public, anon, authenticated;
revoke execute on function public.settle_game(uuid) from public, anon, authenticated;
revoke execute on function public.finalize_due() from public, anon, authenticated;
