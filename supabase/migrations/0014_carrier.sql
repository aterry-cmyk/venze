-- The game carrier ("encargado"): the player in charge of a match. Whoever organizes it starts in
-- charge and can hand it to any player who joined; that player makes the teams, sets where to pay,
-- ticks who paid and can cancel. The carrier can pass it on; the organizer can always take it back.
alter table public.games add column if not exists carrier uuid references public.profiles(id) on delete set null;

-- who is in charge of a game right now
create or replace function public.game_boss(p_game uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(carrier, created_by) from games where id = p_game
$$;
grant execute on function public.game_boss(uuid) to authenticated;

create or replace function public.set_game_carrier(p_game uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'Partido no encontrado.'; end if;
  if auth.uid() is distinct from g.created_by and auth.uid() is distinct from g.carrier then
    raise exception 'Solo quien lleva el partido puede pasarlo.'; end if;
  if g.status <> 'scheduled' then raise exception 'Este partido ya cerró.'; end if;
  if g.tournament_id is not null then raise exception 'En los torneos el partido lo llevan los capitanes.'; end if;
  -- handing it back to the organizer
  if p_user is null or p_user = g.created_by then
    update games set carrier = null where id = p_game;
    if auth.uid() <> g.created_by then
      perform notify(g.created_by, 'game', 'Vuelves a llevar tu partido', 'Te devolvieron el partido.', '/games/' || p_game);
    end if;
    return;
  end if;
  if not exists(select 1 from game_players where game_id = p_game and user_id = p_user) then
    raise exception 'Solo puedes pasarlo a alguien que está en el partido.'; end if;
  update games set carrier = p_user where id = p_game;
  perform notify(p_user, 'game', 'Ahora llevas el partido', 'Armas los equipos, dices dónde pagar y marcas quién pagó.', '/games/' || p_game);
end $$;
grant execute on function public.set_game_carrier(uuid, uuid) to authenticated;

-- the organizer's tools now follow whoever is in charge
create or replace function public.make_teams(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; r record; i int := 0;
begin
  select * into g from games where id = p_game for update;
  if not found or coalesce(g.carrier, g.created_by) <> auth.uid() then raise exception 'Solo quien lleva el partido arma los equipos.'; end if;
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
  if game_boss(p_game) is distinct from auth.uid() then raise exception 'Solo quien lleva el partido marca los pagos.'; end if;
  update game_players set paid = coalesce(p_paid, false) where game_id = p_game and user_id = p_user;
  if not found then raise exception 'Ese jugador no está en el partido.'; end if;
end $$;

create or replace function public.set_pay_to(p_game uuid, p_pay_to text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if game_boss(p_game) is distinct from auth.uid() then raise exception 'Solo quien lleva el partido cambia esto.'; end if;
  insert into game_private (game_id, pay_to) values (p_game, nullif(trim(p_pay_to), ''))
  on conflict (game_id) do update set pay_to = excluded.pay_to;
end $$;

create or replace function public.cancel_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from games where id = p_game and coalesce(carrier, created_by) = auth.uid() and status = 'scheduled' and tournament_id is null) then
    raise exception 'Solo quien lleva el partido puede cancelarlo antes de jugarse.'; end if;
  if exists(select 1 from game_players where game_id = p_game and checked_in_at is not null) then raise exception 'Ya hay jugadores con check-in.'; end if;
  update games set status = 'cancelled' where id = p_game;
  perform notify(user_id, 'game', 'Se canceló un partido', null, '/games/' || p_game) from game_players where game_id = p_game and user_id <> auth.uid();
end $$;

-- leaving the game hands it back to the organizer
create or replace function public.leave_game(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gp game_players; g games; nxt uuid;
begin
  select * into g from games where id = p_game;
  select * into gp from game_players where game_id = p_game and user_id = auth.uid();
  if not found then return; end if;
  if g.status <> 'scheduled' or gp.checked_in_at is not null then raise exception 'No puedes salir después del check-in.'; end if;
  delete from game_players where game_id = p_game and user_id = auth.uid();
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

-- where to pay: the players and whoever is in charge
drop policy if exists game_private_read on public.game_private;
create policy game_private_read on public.game_private for select to authenticated using (
  exists(select 1 from public.game_players gp where gp.game_id = game_private.game_id and gp.user_id = auth.uid())
  or exists(select 1 from public.games g where g.id = game_private.game_id and coalesce(g.carrier, g.created_by) = auth.uid())
);

-- the "game is full" notice goes to whoever is in charge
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
    perform notify(coalesce(g.carrier, g.created_by), 'game', 'Tu partido está completo', 'Ya están todos. Arma los equipos cuando quieras.', '/games/' || p_game);
  end if;
end $$;
