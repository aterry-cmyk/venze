-- Neutral Spanish: the app is used beyond Peru, so no local slang in what the database writes.
-- join a game: 'any' puts you on the smaller side; teams can be balanced later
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
    perform notify(g.created_by, 'game', 'Tu partido está completo', 'Ya están todos. Arma los equipos cuando quieras.', '/games/' || p_game);
  end if;
end $$;

update public.notifications set title = 'Tu partido está completo' where title = 'Tu pichanga está completa';
