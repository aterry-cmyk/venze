-- The new-player flow: richer onboarding, invites, the first-game promo, scouting requests and
-- deleting your own account.

-- ── onboarding details ──
alter table public.profiles add column if not exists category text check (category in ('beginner','amateur','semipro','pro'));
alter table public.profiles add column if not exists school_team text check (length(school_team) <= 60);
alter table public.profiles add column if not exists fav_players text[] not null default '{}'
  check (cardinality(fav_players) <= 3);
alter table public.profiles add column if not exists play_areas text[] not null default '{}'
  check (cardinality(play_areas) <= 3);
alter table public.profiles add column if not exists invited_by uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists onboarded_at timestamptz;

-- who invited you is set once, by the app, never edited by hand
create or replace function public.guard_profile() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    if new.id <> old.id or new.is_minor <> old.is_minor or new.handle <> old.handle or new.created_at <> old.created_at then
      raise exception 'That can''t be changed here.';
    end if;
    if (new.invited_by is distinct from old.invited_by or new.onboarded_at is distinct from old.onboarded_at)
       and coalesce(current_setting('venze.flow', true), '') <> '1' then
      raise exception 'That can''t be changed here.';
    end if;
  end if;
  return new;
end $$;

create or replace function public.phone_verified(p_user uuid) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select phone_confirmed_at is not null from auth.users where id = p_user), false)
$$;
revoke execute on function public.phone_verified(uuid) from public, anon;
grant execute on function public.phone_verified(uuid) to authenticated;

-- the rest of the onboarding form, after complete_onboarding made the profile
create or replace function public.set_player_details(
  p_category text, p_school_team text, p_fav_players text[], p_play_areas text[], p_invited_by text
) returns void language plpgsql security definer set search_path = public as $$
declare me profiles; ref uuid; players text[]; areas text[];
begin
  select * into me from profiles where id = auth.uid();
  if not found then raise exception 'Primero completa tu perfil.'; end if;
  if p_category is not null and p_category not in ('beginner','amateur','semipro','pro') then raise exception 'Elige tu categoría.'; end if;
  select coalesce(array_agg(x), '{}') into players from (select left(trim(x), 40) x from unnest(coalesce(p_fav_players, '{}')) x where trim(x) <> '' limit 3) s;
  select coalesce(array_agg(x), '{}') into areas from (select distinct trim(x) x from unnest(coalesce(p_play_areas, '{}')) x where trim(x) <> '' limit 3) s;
  perform set_config('venze.flow', '1', true);
  update profiles set category = p_category, school_team = nullif(left(trim(coalesce(p_school_team, '')), 60), ''),
    fav_players = players, play_areas = areas, onboarded_at = coalesce(onboarded_at, now())
  where id = auth.uid();
  -- the invite only counts once, and never from yourself
  if me.invited_by is null and nullif(trim(p_invited_by), '') is not null then
    select id into ref from profiles where handle = lower(trim(p_invited_by)) and id <> auth.uid();
    if ref is not null then update profiles set invited_by = ref where id = auth.uid(); end if;
  end if;
  perform set_config('venze.flow', '', true);
end $$;
grant execute on function public.set_player_details(text, text, text[], text[], text) to authenticated;

-- ── invites and the first-game promo ──
-- an invite counts when the friend finished onboarding and verified their phone
create or replace function public.my_invites() returns int
language sql stable security definer set search_path = public, auth as $$
  select count(*)::int from profiles p join auth.users u on u.id = p.id
  where p.invited_by = auth.uid() and p.onboarded_at is not null and u.phone_confirmed_at is not null
$$;
grant execute on function public.my_invites() to authenticated;

create table if not exists public.promo_rewards (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  game_id uuid references public.games(id) on delete set null,
  invites int not null,
  claimed_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_by uuid references public.profiles(id) on delete set null,
  note text check (length(note) <= 200)
);
alter table public.promo_rewards enable row level security;
drop policy if exists promo_read on public.promo_rewards;
create policy promo_read on public.promo_rewards for select to authenticated using (user_id = auth.uid() or public.is_staff());

-- the 1v1 you organized and played (checked in, result settled)
create or replace function public.my_first_duel() returns uuid
language sql stable security definer set search_path = public as $$
  select g.id from games g join game_players gp on gp.game_id = g.id and gp.user_id = auth.uid()
  where g.created_by = auth.uid() and g.mode = '1v1' and g.status in ('played','confirmed') and gp.checked_in_at is not null
  order by g.starts_at limit 1
$$;
grant execute on function public.my_first_duel() to authenticated;

create or replace function public.claim_first_game_reward() returns void
language plpgsql security definer set search_path = public as $$
declare g uuid := my_first_duel(); n int := my_invites();
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero.'; end if;
  if not phone_verified(auth.uid()) then raise exception 'Verifica tu número primero.'; end if;
  if exists(select 1 from promo_rewards where user_id = auth.uid()) then raise exception 'Ya pediste tu premio.'; end if;
  if g is null then raise exception 'Primero juega el 1v1 que organizaste.'; end if;
  if n < 10 then raise exception 'Te faltan % amigos verificados.', 10 - n; end if;
  insert into promo_rewards (user_id, game_id, invites) values (auth.uid(), g, n);
  perform notify(s.user_id, 'staff', 'Premio por pagar', 'Un jugador completó el reto de su primer partido.', '/admin#promo') from staff s;
end $$;
grant execute on function public.claim_first_game_reward() to authenticated;

create or replace function public.staff_mark_reward_paid(p_user uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  update promo_rewards set paid_at = now(), paid_by = auth.uid(), note = left(p_note, 200) where user_id = p_user and paid_at is null;
  if not found then raise exception 'No hay un premio pendiente para ese jugador.'; end if;
  perform notify(p_user, 'promo', 'Tu premio está pagado', 'Gracias por jugar y traer a tu gente.', '/me');
end $$;
grant execute on function public.staff_mark_reward_paid(uuid, text) to authenticated;

-- ── scouting: after 50 games, ask Venze to put you in front of scouts ──
create table if not exists public.scouting_requests (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references public.profiles(id) on delete set null
);
alter table public.scouting_requests enable row level security;
drop policy if exists scouting_read on public.scouting_requests;
create policy scouting_read on public.scouting_requests for select to authenticated using (user_id = auth.uid() or public.is_staff());

create or replace function public.request_scouting() returns void
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select games into n from player_stats where user_id = auth.uid();
  if coalesce(n, 0) < 50 then raise exception 'El scouting se abre a los 50 partidos. Llevas %.', coalesce(n, 0); end if;
  insert into scouting_requests (user_id) values (auth.uid()) on conflict do nothing;
  if not found then raise exception 'Ya lo pediste. El equipo de Venze te contactará.'; end if;
  perform notify(s.user_id, 'staff', 'Pedido de scouting', 'Un jugador con 50 partidos pidió scouting.', '/admin#scouting') from staff s;
end $$;
grant execute on function public.request_scouting() to authenticated;

create or replace function public.staff_handle_scouting(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  update scouting_requests set handled_at = now(), handled_by = auth.uid() where user_id = p_user and handled_at is null;
  if not found then raise exception 'No hay un pedido pendiente de ese jugador.'; end if;
end $$;
grant execute on function public.staff_handle_scouting(uuid) to authenticated;

-- ── deleting your account ──
-- history others rely on (games you organized, teams, courts, reports) stays, without your name
alter table public.games alter column created_by drop not null;
alter table public.games drop constraint if exists games_created_by_fkey;
alter table public.games add constraint games_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.crews alter column created_by drop not null;
alter table public.crews drop constraint if exists crews_created_by_fkey;
alter table public.crews add constraint crews_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.courts alter column added_by drop not null;
alter table public.courts drop constraint if exists courts_added_by_fkey;
alter table public.courts add constraint courts_added_by_fkey foreign key (added_by) references public.profiles(id) on delete set null;
alter table public.tournaments alter column created_by drop not null;
alter table public.tournaments drop constraint if exists tournaments_created_by_fkey;
alter table public.tournaments add constraint tournaments_created_by_fkey foreign key (created_by) references public.profiles(id) on delete set null;
alter table public.score_reports alter column reporter drop not null;
alter table public.score_reports drop constraint if exists score_reports_reporter_fkey;
alter table public.score_reports add constraint score_reports_reporter_fkey foreign key (reporter) references public.profiles(id) on delete set null;
alter table public.disputes alter column raised_by drop not null;
alter table public.disputes drop constraint if exists disputes_raised_by_fkey;
alter table public.disputes add constraint disputes_raised_by_fkey foreign key (raised_by) references public.profiles(id) on delete set null;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare c record; nxt uuid;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero.'; end if;
  -- games you organized that nobody has played yet are cancelled, and the players told
  perform notify(gp.user_id, 'game', 'Se canceló un partido', 'Quien lo organizó eliminó su cuenta.', '/games/' || g.id)
    from games g join game_players gp on gp.game_id = g.id
    where g.created_by = auth.uid() and g.status = 'scheduled' and g.tournament_id is null and gp.user_id <> auth.uid();
  update games set status = 'cancelled' where created_by = auth.uid() and status = 'scheduled' and tournament_id is null
    and not exists(select 1 from game_players where game_id = games.id and checked_in_at is not null);
  -- a team you captain gets a new captain: the longest-standing member
  for c in select crew_id from crew_members where user_id = auth.uid() and role = 'captain' loop
    select user_id into nxt from crew_members where crew_id = c.crew_id and user_id <> auth.uid() order by joined_at limit 1;
    if nxt is not null then update crew_members set role = 'captain' where crew_id = c.crew_id and user_id = nxt; end if;
  end loop;
  delete from auth.users where id = auth.uid();
end $$;
grant execute on function public.delete_my_account() to authenticated;

-- a game whose organizer deleted their account has nobody to tell: skip instead of failing
create or replace function public.notify(u uuid, k text, t text, b text default null, l text default null) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link) select u, k, t, b, l where u is not null
$$;
