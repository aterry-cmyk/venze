-- 0016 · What the design reference needs: game type, invite-only games, clip views.
-- Additive. Competitive games (ranked) pay the win bonus; friendly games pay for showing up and the MVP, not the win.
-- An invite-only game is unlisted: it never shows in open lists, and players join with the link.

alter table public.games add column if not exists private boolean not null default false;
alter table public.posts add column if not exists views int not null default 0 check (views >= 0);

-- create_game: honour the chosen type (ranked) and visibility
drop function if exists public.create_game(text, boolean, uuid, timestamptz, int, int, int, uuid, uuid, text, numeric, text);
create or replace function public.create_game(
  p_mode text, p_ranked boolean, p_court uuid, p_starts_at timestamptz, p_duration int,
  p_level_min int, p_level_max int, p_home_crew uuid default null, p_away_crew uuid default null, p_notes text default null,
  p_cost numeric default null, p_pay_to text default null, p_private boolean default false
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
  insert into games (mode, ranked, court_id, starts_at, duration_min, level_min, level_max, home_crew, away_crew, notes, created_by, cost_total, private)
  values (p_mode, p_mode <> 'training' and coalesce(p_ranked, true), p_court, p_starts_at, coalesce(p_duration, 60), greatest(coalesce(p_level_min, 0), 0),
          least(coalesce(p_level_max, 100), 100), p_home_crew, p_away_crew, nullif(trim(p_notes), ''), auth.uid(), nullif(p_cost, 0), coalesce(p_private, false))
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
revoke execute on function public.create_game(text,boolean,uuid,timestamptz,int,int,int,uuid,uuid,text,numeric,text,boolean) from public, anon;
grant execute on function public.create_game(text,boolean,uuid,timestamptz,int,int,int,uuid,uuid,text,numeric,text,boolean) to authenticated;

-- settle_game: as in 0010, except a friendly (not ranked) pickup pays no win bonus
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
      if g.ranked and r = p.side and n >= 6 and (select count(*) from points_ledger where user_id = p.user_id and kind = 'win' and created_at > now() - interval '1 day') < 3 then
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

-- clip views: counted by the app when a clip starts playing; nobody can set the number by hand
create or replace function public.view_post(p_post uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('venze.view', '1', true);
  update posts set views = views + 1 where id = p_post and not hidden;
  perform set_config('venze.view', '', true);
end $$;
revoke execute on function public.view_post(uuid) from public, anon;
grant execute on function public.view_post(uuid) to authenticated;

create or replace function public.guard_post_views() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.views is distinct from old.views and coalesce(current_setting('venze.view', true), '') <> '1' then
    raise exception 'Las vistas las cuenta Venze.';
  end if;
  return new;
end $$;
drop trigger if exists guard_post_views on public.posts;
create trigger guard_post_views before update on public.posts for each row execute function public.guard_post_views();

create index if not exists games_listed on public.games (starts_at) where not private;
