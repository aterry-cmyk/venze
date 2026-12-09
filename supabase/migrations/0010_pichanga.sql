-- Venze for Lima: courts by district (paid canchas and free losas), pichangas with a cost split and the
-- organizer's Yape, balanced teams, a post-game vote that decides the result by majority, points for
-- showing up and MVP, team invite links, goals proven by video, and staff-curated TikTok/YouTube posts.

-- ───────────── courts ─────────────
alter table public.courts
  add column if not exists district text check (length(district) <= 40),
  add column if not exists kind text not null default 'free' check (kind in ('paid','free')),
  add column if not exists price_hour numeric(7,2) check (price_hour >= 0 and price_hour <= 5000),
  add column if not exists contact text check (length(contact) <= 40),
  add column if not exists address text check (length(address) <= 120),
  add column if not exists sizes text[] not null default '{}',
  add column if not exists verified boolean not null default false,
  add column if not exists verified_at timestamptz,
  add column if not exists place_id text,
  add column if not exists source text not null default 'player' check (source in ('player','staff','google'));
create unique index if not exists courts_place_id on public.courts(place_id) where place_id is not null;
create index if not exists courts_district on public.courts(district);

drop function if exists public.add_court(text, double precision, double precision, text, boolean);
create or replace function public.add_court(
  p_name text, p_lat double precision, p_lng double precision, p_surface text, p_lit boolean,
  p_district text default null, p_kind text default 'free', p_price numeric default null, p_contact text default null, p_address text default null, p_sizes text[] default '{}'
) returns uuid language plpgsql security definer set search_path = public as $$
declare z uuid; c uuid;
begin
  if auth.uid() is null or not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero.'; end if;
  if exists(select 1 from courts where distance_m(lat, lng, p_lat, p_lng) < 60) then raise exception 'Ya hay una cancha en este lugar.'; end if;
  if (select count(*) from courts where added_by = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Puedes agregar 5 canchas al día.'; end if;
  if p_kind not in ('paid','free') then raise exception 'Indica si la cancha es pagada o gratis.'; end if;
  select id into z from zones where distance_m(lat, lng, p_lat, p_lng) <= radius_m order by distance_m(lat, lng, p_lat, p_lng) limit 1;
  if z is null then insert into zones (name, lat, lng) values (trim(p_name), p_lat, p_lng) returning id into z; end if;
  insert into courts (name, lat, lng, surface, lit, zone_id, added_by, district, kind, price_hour, contact, address, sizes, source)
  values (trim(p_name), p_lat, p_lng, coalesce(p_surface, 'turf'), coalesce(p_lit, false), z, auth.uid(), nullif(trim(p_district), ''),
          p_kind, case when p_kind = 'paid' then p_price end, nullif(trim(p_contact), ''), nullif(trim(p_address), ''), coalesce(p_sizes, '{}'), 'player')
  returning id into c;
  return c;
end $$;

-- staff add or correct a court (also used by the court finder); publishing never marks it confirmed by itself
create or replace function public.staff_save_court(
  p_id uuid, p_name text, p_lat double precision, p_lng double precision, p_district text, p_kind text,
  p_price numeric, p_contact text, p_address text, p_sizes text[], p_surface text, p_lit boolean, p_place_id text, p_verified boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare z uuid; c uuid := p_id;
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  if p_kind not in ('paid','free') then raise exception 'Indica si la cancha es pagada o gratis.'; end if;
  if c is null then
    if p_place_id is not null and exists(select 1 from courts where place_id = p_place_id) then raise exception 'Esa cancha ya está publicada.'; end if;
    if exists(select 1 from courts where distance_m(lat, lng, p_lat, p_lng) < 40 and lower(name) = lower(trim(p_name))) then raise exception 'Esa cancha ya está publicada.'; end if;
    select id into z from zones where distance_m(lat, lng, p_lat, p_lng) <= radius_m order by distance_m(lat, lng, p_lat, p_lng) limit 1;
    if z is null then insert into zones (name, lat, lng) values (trim(p_name), p_lat, p_lng) returning id into z; end if;
    insert into courts (name, lat, lng, surface, lit, zone_id, added_by, district, kind, price_hour, contact, address, sizes, place_id, source, verified, verified_at)
    values (trim(p_name), p_lat, p_lng, coalesce(p_surface, 'turf'), coalesce(p_lit, false), z, auth.uid(), p_district, p_kind,
            case when p_kind = 'paid' then p_price end, nullif(trim(p_contact), ''), nullif(trim(p_address), ''), coalesce(p_sizes, '{}'),
            p_place_id, case when p_place_id is null then 'staff' else 'google' end, coalesce(p_verified, false), case when p_verified then now() end)
    returning id into c;
  else
    update courts set name = trim(p_name), lat = p_lat, lng = p_lng, district = p_district, kind = p_kind,
      price_hour = case when p_kind = 'paid' then p_price end, contact = nullif(trim(p_contact), ''), address = nullif(trim(p_address), ''),
      sizes = coalesce(p_sizes, '{}'), surface = coalesce(p_surface, surface), lit = coalesce(p_lit, lit),
      verified = coalesce(p_verified, verified), verified_at = case when p_verified and not verified then now() else verified_at end
    where id = c;
    if not found then raise exception 'Cancha no encontrada.'; end if;
  end if;
  return c;
end $$;

-- ───────────── pichangas: cost, Yape, who paid, teams, vote ─────────────
alter table public.games
  add column if not exists cost_total numeric(7,2) check (cost_total >= 0 and cost_total <= 10000),
  add column if not exists winner text check (winner in ('home','away','draw')),
  add column if not exists teams_at timestamptz,
  add column if not exists vote_asked_at timestamptz;
alter table public.games drop constraint if exists games_status_check;
alter table public.games add constraint games_status_check check (status in ('scheduled','awaiting','confirmed','played','disputed','cancelled','expired'));
alter table public.game_players add column if not exists paid boolean not null default false;

-- the organizer's Yape/Plin number: only players in the game can read it
create table if not exists public.game_private (
  game_id uuid primary key references public.games(id) on delete cascade,
  pay_to text check (length(pay_to) <= 60)
);
alter table public.game_private enable row level security;
drop policy if exists game_private_read on public.game_private;
create policy game_private_read on public.game_private for select to authenticated using (
  exists(select 1 from public.game_players gp where gp.game_id = game_private.game_id and gp.user_id = auth.uid())
  or exists(select 1 from public.games g where g.id = game_private.game_id and g.created_by = auth.uid())
);

create table if not exists public.game_votes (
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  result text not null check (result in ('home','away','draw')),
  mvp uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (game_id, user_id),
  check (mvp is null or mvp <> user_id)
);
alter table public.game_votes enable row level security;
drop policy if exists game_votes_read on public.game_votes;
create policy game_votes_read on public.game_votes for select to authenticated using (
  user_id = auth.uid() or exists(select 1 from public.game_players gp where gp.game_id = game_votes.game_id and gp.user_id = auth.uid())
);

alter table public.player_stats
  add column if not exists mvps int not null default 0,
  add column if not exists no_shows int not null default 0;
alter table public.points_ledger drop constraint if exists points_ledger_kind_check;
alter table public.points_ledger add constraint points_ledger_kind_check
  check (kind in ('win','draw','participation','training','scorekeeper','goal','level_goal','admin','played','mvp'));

-- a winner chosen by vote counts like a score; no score and no winner means played without a result
create or replace function public.game_result(g games) returns text language sql immutable as $$
  select case when g.winner is not null then g.winner
              when g.home_score is null or g.away_score is null then 'none'
              when g.home_score > g.away_score then 'home' when g.away_score > g.home_score then 'away'
              when g.tiebreak is not null then g.tiebreak else 'draw' end
$$;

drop function if exists public.create_game(text, boolean, uuid, timestamptz, int, int, int, uuid, uuid, text);
create or replace function public.create_game(
  p_mode text, p_ranked boolean, p_court uuid, p_starts_at timestamptz, p_duration int,
  p_level_min int, p_level_max int, p_home_crew uuid default null, p_away_crew uuid default null, p_notes text default null,
  p_cost numeric default null, p_pay_to text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare lvl int := my_level(); g uuid; need int := mode_min_level(p_mode);
begin
  if lvl < 0 then raise exception 'Completa tu perfil primero.'; end if;
  if need is null then raise exception 'Elige un formato.'; end if;
  if lvl < need then raise exception 'Ese formato se desbloquea en el nivel %.', need; end if;
  if p_mode in ('championship','championship_pro','state','national','league') then raise exception 'Los partidos de torneo salen del torneo.'; end if;
  if p_starts_at < now() - interval '10 minutes' or p_starts_at > now() + interval '30 days' then raise exception 'Elige una hora dentro de los próximos 30 días.'; end if;
  if (select count(*) from games where created_by = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Puedes organizar 10 partidos al día.'; end if;
  if p_home_crew is not null and p_home_crew is distinct from my_crew() then raise exception 'Solo puedes jugar por tu propio equipo.'; end if;
  if p_home_crew is not null and p_home_crew = p_away_crew then raise exception 'Un equipo no puede jugar contra sí mismo.'; end if;
  if p_cost is not null and (p_cost < 0 or p_cost > 10000) then raise exception 'Revisa el costo de la cancha.'; end if;
  insert into games (mode, ranked, court_id, starts_at, duration_min, level_min, level_max, home_crew, away_crew, notes, created_by, cost_total)
  values (p_mode, p_mode <> 'training', p_court, p_starts_at, coalesce(p_duration, 60), greatest(coalesce(p_level_min, 0), 0),
          least(coalesce(p_level_max, 100), 100), p_home_crew, p_away_crew, nullif(trim(p_notes), ''), auth.uid(), nullif(p_cost, 0))
  returning id into g;
  if nullif(trim(p_pay_to), '') is not null then insert into game_private (game_id, pay_to) values (g, trim(p_pay_to)); end if;
  insert into game_players (game_id, user_id, side, captain) values (g, auth.uid(), 'home', true);
  if p_away_crew is not null then
    perform notify(m.user_id, 'challenge', (select name from crews where id = p_home_crew) || ' retó a tu equipo',
      initcap(replace(p_mode, '_', ' ')), '/games/' || g)
    from crew_members m where m.crew_id = p_away_crew and m.role = 'captain';
  end if;
  return g;
end $$;

-- join a pichanga: 'any' puts you on the smaller side; teams can be balanced later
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
  select fair_play into fp from player_stats where user_id = auth.uid();
  if fp < 60 then raise exception 'Faltaste a varios partidos. Tu confiabilidad está muy baja por ahora.'; end if;
  if p_side = 'home' and g.home_crew is not null and my_crew() is distinct from g.home_crew then raise exception 'Ese lado es para jugadores de %.', (select name from crews where id = g.home_crew); end if;
  if p_side = 'away' and g.away_crew is not null and my_crew() is distinct from g.away_crew then raise exception 'Ese lado es para jugadores de %.', (select name from crews where id = g.away_crew); end if;
  if side_count(p_game, p_side) >= side_n then raise exception 'El partido está lleno.'; end if;
  if p_side = 'away' and not exists(select 1 from game_players where game_id = p_game and side = 'away' and captain) then cap := true; end if;
  insert into game_players (game_id, user_id, side, captain) values (p_game, auth.uid(), p_side, cap);
  if side_count(p_game, 'home') + side_count(p_game, 'away') = side_n * 2 then
    perform notify(g.created_by, 'game', 'Tu pichanga está completa', 'Ya están todos. Arma los equipos cuando quieras.', '/games/' || p_game);
  end if;
end $$;

-- balanced teams: strongest first, snake order (A B B A A B …)
create or replace function public.make_teams(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; r record; i int := 0;
begin
  select * into g from games where id = p_game for update;
  if not found or g.created_by <> auth.uid() then raise exception 'Solo quien organiza arma los equipos.'; end if;
  if g.tournament_id is not null or g.home_crew is not null or g.away_crew is not null then raise exception 'Este partido ya tiene equipos fijos.'; end if;
  if g.status not in ('scheduled') or g.starts_at + make_interval(mins => g.duration_min) < now() then raise exception 'Este partido ya cerró.'; end if;
  if (select count(*) from game_players where game_id = p_game and side in ('home','away')) < 2 then raise exception 'Faltan jugadores para armar equipos.'; end if;
  for r in select gp.user_id from game_players gp join player_stats s on s.user_id = gp.user_id
           where gp.game_id = p_game and gp.side in ('home','away') order by s.level desc, s.points desc, gp.joined_at loop
    update game_players set side = case when i % 4 in (0, 3) then 'home' else 'away' end, captain = false where game_id = p_game and user_id = r.user_id;
    i := i + 1;
  end loop;
  update games set teams_at = now() where id = p_game;
  perform notify(user_id, 'game', 'Equipos armados', 'Mira en qué equipo juegas.', '/games/' || p_game) from game_players where game_id = p_game and user_id <> auth.uid();
end $$;

create or replace function public.set_paid(p_game uuid, p_user uuid, p_paid boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from games where id = p_game and created_by = auth.uid()) then raise exception 'Solo quien organiza marca los pagos.'; end if;
  update game_players set paid = coalesce(p_paid, false) where game_id = p_game and user_id = p_user;
  if not found then raise exception 'Ese jugador no está en el partido.'; end if;
end $$;

create or replace function public.set_pay_to(p_game uuid, p_pay_to text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from games where id = p_game and created_by = auth.uid()) then raise exception 'Solo quien organiza cambia esto.'; end if;
  insert into game_private (game_id, pay_to) values (p_game, nullif(trim(p_pay_to), ''))
  on conflict (game_id) do update set pay_to = excluded.pay_to;
end $$;

-- after the game, everyone who checked in votes: who won, and the MVP. Half of them agreeing decides it.
create or replace function public.vote_result(p_game uuid, p_result text, p_mvp uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare g games; n int; top text; top_n int;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Partido no encontrado.'; end if;
  if g.tournament_id is not null then raise exception 'En los torneos el resultado lo registra la organización.'; end if;
  if g.mode = 'training' then raise exception 'Los entrenamientos no tienen resultado.'; end if;
  if g.settled_at is not null or g.status not in ('scheduled','awaiting','confirmed') then raise exception 'La votación ya cerró.'; end if;
  if now() < g.starts_at + make_interval(mins => g.duration_min) - interval '15 minutes' then raise exception 'Vota cuando termine el partido.'; end if;
  if not exists(select 1 from game_players where game_id = p_game and user_id = auth.uid() and checked_in_at is not null and side in ('home','away')) then
    raise exception 'Solo votan los que hicieron check-in en la cancha.'; end if;
  if p_result not in ('home','away','draw') then raise exception 'Elige quién ganó.'; end if;
  if p_mvp is not null and (p_mvp = auth.uid() or not exists(select 1 from game_players where game_id = p_game and user_id = p_mvp and checked_in_at is not null)) then
    raise exception 'El MVP tiene que ser otro jugador que estuvo en la cancha.'; end if;
  insert into game_votes (game_id, user_id, result, mvp) values (p_game, auth.uid(), p_result, p_mvp)
  on conflict (game_id, user_id) do update set result = excluded.result, mvp = excluded.mvp, created_at = now();
  select count(*) into n from game_players where game_id = p_game and checked_in_at is not null and side in ('home','away');
  select result, count(*) into top, top_n from game_votes where game_id = p_game group by result order by count(*) desc limit 1;
  if top_n >= 2 and top_n * 2 >= n and not exists(select 1 from game_votes where game_id = p_game and result <> top group by result having count(*) = top_n) then
    update games set winner = top, status = 'confirmed' where id = p_game;
    return 'decided';
  end if;
  update games set winner = null, status = 'awaiting' where id = p_game;
  return 'counted';
end $$;

-- pay out a game once. Pichangas: +25 for showing up, +25 for a win the majority confirmed, +50 for the MVP.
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
    for p in select * from game_players where game_id = p_game and side in ('home','away') loop
      if p.checked_in_at is null then
        update player_stats set fair_play = greatest(fair_play - 5, 0), no_shows = no_shows + 1 where user_id = p.user_id;
        continue;
      end if;
      update player_stats set games = games + 1,
        wins = wins + (r = p.side)::int, losses = losses + (r in ('home','away') and r <> p.side)::int, draws = draws + (r = 'draw')::int,
        fair_play = least(fair_play + 1, 100)
        where user_id = p.user_id;
      if n >= 2 then perform award(p.user_id, 25, 'played', p_game, null, 'Jugaste'); end if;
      -- a win pays when at least 6 played; at most 3 paid wins a day
      if r = p.side and n >= 6 and (select count(*) from points_ledger where user_id = p.user_id and kind = 'win' and created_at > now() - interval '1 day') < 3 then
        perform award(p.user_id, 25, 'win', p_game, null, 'Ganaste');
      end if;
    end loop;
    select v.mvp, count(*) into v_mvp, v_mvp_n from game_votes v where v.game_id = p_game and v.mvp is not null group by v.mvp order by count(*) desc limit 1;
    if v_mvp is not null and v_mvp_n >= 2 and not exists(
        select 1 from game_votes v where v.game_id = p_game and v.mvp is not null and v.mvp <> v_mvp group by v.mvp having count(*) = v_mvp_n) then
      update player_stats set mvps = mvps + 1 where user_id = v_mvp;
      perform award(v_mvp, 50, 'mvp', p_game, null, 'MVP');
      perform notify(v_mvp, 'mvp', '¡Fuiste el MVP!', 'Tus compañeros te votaron. +50 puntos.', '/games/' || p_game);
    end if;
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

-- captains' score reports stay for tournaments only; pichangas are decided by vote
create or replace function public.report_score_guard() returns trigger language plpgsql as $$
begin
  if (select tournament_id from public.games where id = new.game_id) is null then
    raise exception 'El resultado lo votan los jugadores al final del partido.'; end if;
  return new;
end $$;
drop trigger if exists report_score_guard on public.score_reports;
create trigger report_score_guard before insert or update on public.score_reports for each row execute function public.report_score_guard();

-- the 5-minute job: run the draft clock, ask "who won?", settle pichangas 3 hours after they end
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
  return n;
end $$;

-- ───────────── teams (crews) join by link ─────────────
-- the code lives in its own table so only the team's members can read it
create table if not exists public.crew_invites (
  crew_id uuid primary key references public.crews(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.crew_invites enable row level security;
drop policy if exists crew_invites_read on public.crew_invites;
create policy crew_invites_read on public.crew_invites for select to authenticated using (crew_id = public.my_crew());

create or replace function public.crew_invite() returns text
language plpgsql security definer set search_path = public as $$
declare c uuid := my_crew(); v text;
begin
  if c is null then raise exception 'Primero crea o únete a un equipo.'; end if;
  if (select event_id from crews where id = c) is not null then raise exception 'Los equipos de torneo no tienen enlace.'; end if;
  select code into v from crew_invites where crew_id = c;
  if v is null then
    v := lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    insert into crew_invites (crew_id, code) values (c, v);
  end if;
  return v;
end $$;

create or replace function public.join_crew_by_code(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c crews; minor boolean;
begin
  select k.* into c from crew_invites i join crews k on k.id = i.crew_id where i.code = lower(trim(p_code)) and k.event_id is null;
  if not found then raise exception 'Ese enlace de invitación no es válido.'; end if;
  if not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Completa tu perfil primero.'; end if;
  if exists(select 1 from crew_members where user_id = auth.uid()) then
    if exists(select 1 from crew_members where user_id = auth.uid() and crew_id = c.id) then return c.id; end if;
    raise exception 'Ya estás en un equipo. Sal de ese primero.'; end if;
  select is_minor into minor from profiles where id = auth.uid();
  if minor <> c.youth then raise exception 'Los menores de 16 solo juegan en equipos juveniles.'; end if;
  if (select count(*) from crew_members where crew_id = c.id) >= 30 then raise exception 'Ese equipo está lleno.'; end if;
  insert into crew_members (crew_id, user_id, role) values (c.id, auth.uid(), 'member');
  delete from crew_requests where user_id = auth.uid();
  perform notify(m.user_id, 'crew', 'Nuevo jugador en ' || c.name, (select display_name from profiles where id = auth.uid()) || ' entró con tu enlace.', '/crew')
  from crew_members m where m.crew_id = c.id and m.role = 'captain';
  return c.id;
end $$;

-- the team's name for an invite link, before joining (works signed out for the link preview)
create or replace function public.crew_for_invite(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', k.name, 'tag', k.tag, 'area', k.area, 'youth', k.youth,
    'members', (select count(*) from crew_members where crew_id = k.id))
  from crew_invites i join crews k on k.id = i.crew_id where i.code = lower(trim(p_code)) and k.event_id is null
$$;

-- ───────────── posts: goals proven by video, staff embeds ─────────────
alter table public.posts
  add column if not exists is_goal boolean not null default false,
  add column if not exists embed_kind text check (embed_kind in ('tiktok','youtube')),
  add column if not exists embed_id text check (embed_id ~ '^[A-Za-z0-9_-]{6,40}$'),
  add column if not exists embed_author text check (length(embed_author) <= 60);
alter table public.posts alter column media_path drop not null;
alter table public.posts alter column media_kind drop not null;
alter table public.posts drop constraint if exists posts_media_or_embed;
alter table public.posts add constraint posts_media_or_embed check (
  (media_path is not null and media_kind is not null and embed_kind is null) or (embed_kind is not null and embed_id is not null and media_path is null));

create or replace function public.guard_post() returns trigger language plpgsql as $$
begin
  if (select is_minor from public.profiles where id = new.user_id) then new.crew_only := true; end if;
  if new.embed_kind is not null then
    if not public.is_staff() then raise exception 'Solo el equipo de Venze publica videos de TikTok o YouTube.'; end if;
    new.is_goal := false;
    return new;
  end if;
  if split_part(new.media_path, '/', 1) <> new.user_id::text then raise exception 'Sube el archivo primero.'; end if;
  if new.is_goal and (new.media_kind <> 'video' or new.game_id is null or not exists(
      select 1 from public.game_players where game_id = new.game_id and user_id = new.user_id and checked_in_at is not null)) then
    raise exception 'Un gol cuenta con video de un partido donde hiciste check-in.'; end if;
  return new;
end $$;

-- ───────────── grants ─────────────
revoke execute on function public.add_court(text,double precision,double precision,text,boolean,text,text,numeric,text,text,text[]) from public, anon;
grant execute on function public.add_court(text,double precision,double precision,text,boolean,text,text,numeric,text,text,text[]) to authenticated;
revoke execute on function public.staff_save_court(uuid,text,double precision,double precision,text,text,numeric,text,text,text[],text,boolean,text,boolean) from public, anon;
grant execute on function public.staff_save_court(uuid,text,double precision,double precision,text,text,numeric,text,text,text[],text,boolean,text,boolean) to authenticated;
revoke execute on function public.create_game(text,boolean,uuid,timestamptz,int,int,int,uuid,uuid,text,numeric,text) from public, anon;
grant execute on function public.create_game(text,boolean,uuid,timestamptz,int,int,int,uuid,uuid,text,numeric,text) to authenticated;
revoke execute on function public.make_teams(uuid) from public, anon;
grant execute on function public.make_teams(uuid) to authenticated;
revoke execute on function public.set_paid(uuid,uuid,boolean) from public, anon;
grant execute on function public.set_paid(uuid,uuid,boolean) to authenticated;
revoke execute on function public.set_pay_to(uuid,text) from public, anon;
grant execute on function public.set_pay_to(uuid,text) to authenticated;
revoke execute on function public.vote_result(uuid,text,uuid) from public, anon;
grant execute on function public.vote_result(uuid,text,uuid) to authenticated;
revoke execute on function public.crew_invite() from public, anon;
grant execute on function public.crew_invite() to authenticated;
revoke execute on function public.join_crew_by_code(text) from public, anon;
grant execute on function public.join_crew_by_code(text) to authenticated;
revoke execute on function public.settle_game(uuid) from public, anon, authenticated;
revoke execute on function public.report_score_guard() from public, anon, authenticated;
revoke all on function public.crew_for_invite(text) from public;
grant execute on function public.crew_for_invite(text) to anon, authenticated;
