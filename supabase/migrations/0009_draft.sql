-- Player draft for official events: players enter solo, staff name 8 captains, captains pick live on a clock (snake order).
-- Drafted teams are event-only crews (crews.event_id); nobody leaves their own crew to play.

alter table public.tournaments
  add column if not exists entry text not null default 'crews' check (entry in ('crews','draft')),
  add column if not exists draft_at timestamptz,
  add column if not exists draft_rounds int not null default 6 check (draft_rounds between 1 and 14),
  add column if not exists pick_seconds int not null default 90 check (pick_seconds between 20 and 600),
  add column if not exists draft_state text not null default 'pool' check (draft_state in ('pool','live','done')),
  add column if not exists pick_no int not null default 0,
  add column if not exists pick_deadline timestamptz;

alter table public.crews add column if not exists event_id uuid references public.tournaments(id) on delete set null;
create index if not exists crews_event_id on public.crews(event_id) where event_id is not null;
alter table public.tournament_roster add column if not exists captain boolean not null default false;

create table if not exists public.draft_pool (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  position text check (position in ('GK','DF','MF','FW')),
  pitch text check (length(pitch) <= 140),
  waiver_accepted_at timestamptz not null,
  waiver_version text not null,
  entered_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);
alter table public.draft_pool enable row level security;
drop policy if exists draft_pool_read on public.draft_pool;
create policy draft_pool_read on public.draft_pool for select to authenticated using (true);

create table if not exists public.draft_picks (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  pick_no int not null,
  round int not null,
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  auto boolean not null default false,
  made_at timestamptz not null default now(),
  primary key (tournament_id, pick_no),
  unique (tournament_id, user_id)
);
alter table public.draft_picks enable row level security;
drop policy if exists draft_picks_read on public.draft_picks;
create policy draft_picks_read on public.draft_picks for select to authenticated using (true);

-- an official event whose teams are drafted. Registration (the pool) closes when the draft starts.
create or replace function public.staff_create_draft_event(
  p_name text, p_slug text, p_format text, p_court uuid, p_kickoff timestamptz, p_draft_at timestamptz,
  p_prize text, p_description text, p_venue_note text, p_min_age int default 18, p_rounds int default null, p_pick_seconds int default 90
) returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid; side int := mode_side_size(p_format); r int;
begin
  if p_draft_at is null or p_draft_at > p_kickoff then raise exception 'The draft has to happen before kick-off.'; end if;
  r := coalesce(p_rounds, side + 1);
  if r + 1 < side or r + 1 > side * 2 then raise exception 'A % team needs % to % players: pick % to % rounds.', p_format, side, side * 2, side - 1, side * 2 - 1; end if;
  t := staff_create_event(p_name, p_slug, p_format, p_court, p_kickoff, p_draft_at, p_prize, p_description, p_venue_note, p_min_age, 8, 'groups', false);
  update tournaments set entry = 'draft', draft_at = p_draft_at, draft_rounds = r, pick_seconds = coalesce(p_pick_seconds, 90) where id = t;
  return t;
end $$;

create or replace function public.enter_draft(p_t uuid, p_position text, p_pitch text, p_waiver boolean) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments;
begin
  select * into t from tournaments where id = p_t;
  if not found or t.entry <> 'draft' then raise exception 'This event has no draft.'; end if;
  if t.draft_state <> 'pool' or t.status <> 'registration' then raise exception 'The draft has started. Entries are closed.'; end if;
  if now() > coalesce(t.registration_closes_at, t.draft_at) then raise exception 'Entries are closed.'; end if;
  if not exists(select 1 from profiles where id = auth.uid()) then raise exception 'Finish setting up your profile first.'; end if;
  if coalesce(age_on(auth.uid(), (t.kickoff_at at time zone 'UTC')::date), 0) < t.min_age then raise exception 'This event is for players % and older.', t.min_age; end if;
  if p_waiver is not true then raise exception 'Accept the waiver to enter.'; end if;
  if exists(select 1 from tournament_roster where tournament_id = p_t and user_id = auth.uid()) then raise exception 'You''re already on a team for this event.'; end if;
  insert into draft_pool (tournament_id, user_id, position, pitch, waiver_accepted_at, waiver_version)
  values (p_t, auth.uid(), nullif(p_position, ''), nullif(trim(p_pitch), ''), now(), t.waiver_version)
  on conflict (tournament_id, user_id) do update set position = excluded.position, pitch = excluded.pitch;
end $$;

create or replace function public.leave_draft(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select draft_state from tournaments where id = p_t) <> 'pool' then raise exception 'The draft has started.'; end if;
  delete from draft_pool where tournament_id = p_t and user_id = auth.uid();
  if not found then raise exception 'You''re not in the draft.'; end if;
end $$;

-- staff name a captain from the pool and their team. The captain leaves the pool and leads the team.
create or replace function public.staff_add_draft_team(p_t uuid, p_captain uuid, p_name text, p_tag text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t tournaments; p draft_pool; c uuid;
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  select * into t from tournaments where id = p_t for update;
  if t.entry <> 'draft' or t.draft_state <> 'pool' then raise exception 'Teams are set before the draft starts.'; end if;
  if (select count(*) from tournament_entries where tournament_id = p_t) >= t.size then raise exception 'All % teams are set.', t.size; end if;
  select * into p from draft_pool where tournament_id = p_t and user_id = p_captain;
  if not found then raise exception 'A captain has to be in the draft pool.'; end if;
  insert into crews (name, tag, area, open, youth, created_by, event_id)
  values (trim(p_name), upper(trim(p_tag)), t.name, false, false, p_captain, p_t) returning id into c;
  insert into tournament_entries (tournament_id, crew_id) values (p_t, c);
  insert into tournament_roster (tournament_id, crew_id, user_id, waiver_accepted_at, waiver_version, captain)
  values (p_t, c, p_captain, p.waiver_accepted_at, p.waiver_version, true);
  delete from draft_pool where tournament_id = p_t and user_id = p_captain;
  perform notify(p_captain, 'event', 'You''re a captain: ' || trim(p_name), 'You pick your team live in the ' || t.name || ' draft.', '/e/' || t.slug || '/draft');
  return c;
end $$;

create or replace function public.staff_remove_draft_team(p_t uuid, p_crew uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r tournament_roster;
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  if (select draft_state from tournaments where id = p_t) <> 'pool' then raise exception 'The draft has started.'; end if;
  select * into r from tournament_roster where tournament_id = p_t and crew_id = p_crew and captain;
  if not found then raise exception 'Team not found.'; end if;
  insert into draft_pool (tournament_id, user_id, waiver_accepted_at, waiver_version) values (p_t, r.user_id, r.waiver_accepted_at, r.waiver_version) on conflict do nothing;
  delete from tournament_roster where tournament_id = p_t and crew_id = p_crew;
  delete from tournament_entries where tournament_id = p_t and crew_id = p_crew;
  delete from crews where id = p_crew and event_id = p_t;
end $$;

-- which team picks: snake order over seeds 1..size
create or replace function public._draft_team(p_t uuid, p_pick int) returns uuid
language sql stable security definer set search_path = public as $$
  select e.crew_id from tournament_entries e, tournaments t
  where t.id = p_t and e.tournament_id = p_t
    and e.seed = case when (p_pick / t.size) % 2 = 0 then p_pick % t.size + 1 else t.size - p_pick % t.size end
$$;

create or replace function public.start_draft(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments;
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  select * into t from tournaments where id = p_t for update;
  if t.entry <> 'draft' or t.draft_state <> 'pool' then raise exception 'This draft has already started.'; end if;
  if (select count(*) from tournament_entries where tournament_id = p_t) <> t.size then raise exception 'Name all % captains first.', t.size; end if;
  if (select count(*) from draft_pool where tournament_id = p_t) < t.size * (t.roster_min - 1) then
    raise exception 'Not enough players in the pool: every team needs % more.', t.roster_min - 1; end if;
  update tournament_entries e set seed = s.n from (
    select crew_id, row_number() over (order by random())::int n from tournament_entries where tournament_id = p_t) s
  where e.tournament_id = p_t and e.crew_id = s.crew_id;
  update tournaments set draft_state = 'live', pick_no = 0, pick_deadline = now() + make_interval(secs => pick_seconds),
    registration_closes_at = least(registration_closes_at, now()) where id = p_t;
  perform notify(r.user_id, 'event', 'The draft is live', t.name, '/e/' || t.slug || '/draft')
  from (select user_id from draft_pool where tournament_id = p_t union select user_id from tournament_roster where tournament_id = p_t) r;
end $$;

create or replace function public._draft_take(p_t uuid, p_user uuid, p_auto boolean) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments; c uuid; p draft_pool; total int;
begin
  select * into t from tournaments where id = p_t for update;
  c := _draft_team(p_t, t.pick_no);
  select * into p from draft_pool where tournament_id = p_t and user_id = p_user;
  if not found or exists(select 1 from draft_picks where tournament_id = p_t and user_id = p_user) then raise exception 'That player is already taken.'; end if;
  insert into draft_picks (tournament_id, pick_no, round, crew_id, user_id, auto) values (p_t, t.pick_no, t.pick_no / t.size + 1, c, p_user, p_auto);
  insert into tournament_roster (tournament_id, crew_id, user_id, waiver_accepted_at, waiver_version) values (p_t, c, p_user, p.waiver_accepted_at, p.waiver_version);
  total := t.size * t.draft_rounds;
  if t.pick_no + 1 >= total or not exists(select 1 from draft_pool d where d.tournament_id = p_t
      and not exists(select 1 from draft_picks x where x.tournament_id = p_t and x.user_id = d.user_id)) then
    update tournaments set pick_no = t.pick_no + 1, draft_state = 'done', pick_deadline = null where id = p_t;
  else
    update tournaments set pick_no = t.pick_no + 1, pick_deadline = now() + make_interval(secs => t.pick_seconds) where id = p_t;
  end if;
  perform notify(p_user, 'event', 'You''ve been drafted by ' || (select name from crews where id = c),
    'Round ' || (t.pick_no / t.size + 1) || ', pick ' || (t.pick_no + 1) || ' · ' || t.name, '/e/' || t.slug || '/draft');
end $$;

-- the captain on the clock picks
create or replace function public.draft_pick(p_t uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments;
begin
  perform draft_tick(p_t);
  select * into t from tournaments where id = p_t;
  if t.entry is distinct from 'draft' or t.draft_state <> 'live' then raise exception 'The draft isn''t live.'; end if;
  if not exists(select 1 from tournament_roster where tournament_id = p_t and crew_id = _draft_team(p_t, t.pick_no) and user_id = auth.uid() and captain) then
    raise exception 'You''re not on the clock.'; end if;
  perform _draft_take(p_t, p_user, false);
end $$;

-- when the clock runs out, take the best available player (level, then points). Safe for anyone to call.
create or replace function public.draft_tick(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments; best uuid;
begin
  select * into t from tournaments where id = p_t;
  if t.entry is distinct from 'draft' or t.draft_state <> 'live' or t.pick_deadline > now() then return; end if;
  select * into t from tournaments where id = p_t for update skip locked;
  if not found or t.draft_state <> 'live' or t.pick_deadline > now() then return; end if;
  select d.user_id into best from draft_pool d join player_stats s on s.user_id = d.user_id
  where d.tournament_id = p_t and not exists(select 1 from draft_picks x where x.tournament_id = p_t and x.user_id = d.user_id)
  order by s.level desc, s.points desc, d.entered_at limit 1;
  if best is null then update tournaments set draft_state = 'done', pick_deadline = null where id = p_t; return; end if;
  perform _draft_take(p_t, best, true);
end $$;

-- the live board everyone watches (signed out too): players consent to being shown when they enter.
create or replace function public.draft_board(p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t tournaments; me uuid := auth.uid();
begin
  select * into t from tournaments where slug = lower(p_slug) and official and entry = 'draft';
  if not found then return null; end if;
  perform draft_tick(t.id);
  select * into t from tournaments where id = t.id;
  return jsonb_build_object(
    'id', t.id, 'name', t.name, 'slug', t.slug, 'prize', t.prize, 'format', t.format, 'status', t.status,
    'state', t.draft_state, 'draft_at', t.draft_at, 'kickoff_at', t.kickoff_at, 'rounds', t.draft_rounds, 'size', t.size,
    'pick_seconds', t.pick_seconds, 'pick_no', t.pick_no, 'deadline', t.pick_deadline, 'now', now(),
    'on_clock', case when t.draft_state = 'live' then _draft_team(t.id, t.pick_no) end,
    'my_team', (select r.crew_id from tournament_roster r where r.tournament_id = t.id and r.user_id = me and r.captain),
    'in_pool', exists(select 1 from draft_pool where tournament_id = t.id and user_id = me),
    'teams', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'tag', c.tag, 'seed', e.seed,
               'captain', (select jsonb_build_object('name', pr.display_name, 'handle', pr.handle) from tournament_roster r join profiles pr on pr.id = r.user_id
                           where r.tournament_id = t.id and r.crew_id = c.id and r.captain))
               order by e.seed nulls last, e.created_at) from tournament_entries e join crews c on c.id = e.crew_id where e.tournament_id = t.id), '[]'),
    'picks', coalesce((select jsonb_agg(jsonb_build_object('pick', x.pick_no + 1, 'round', x.round, 'team', x.crew_id, 'auto', x.auto, 'at', x.made_at,
               'player', jsonb_build_object('name', pr.display_name, 'handle', pr.handle, 'position', d.position, 'level', s.level))
               order by x.pick_no) from draft_picks x join profiles pr on pr.id = x.user_id join player_stats s on s.user_id = x.user_id
               left join draft_pool d on d.tournament_id = x.tournament_id and d.user_id = x.user_id where x.tournament_id = t.id), '[]'),
    'pool', coalesce((select jsonb_agg(jsonb_build_object('id', d.user_id, 'name', pr.display_name, 'handle', pr.handle, 'position', d.position,
               'pitch', d.pitch, 'level', s.level, 'games', s.games, 'wins', s.wins) order by s.level desc, s.points desc, d.entered_at)
               from draft_pool d join profiles pr on pr.id = d.user_id join player_stats s on s.user_id = d.user_id
               where d.tournament_id = t.id and not exists(select 1 from draft_picks x where x.tournament_id = t.id and x.user_id = d.user_id)), '[]'));
end $$;

-- seat the event captain first, whether the team is a crew or a drafted team
create or replace function public._seat(p_game uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g games; side text; c uuid; cap uuid;
begin
  select * into g from games where id = p_game;
  foreach side in array array['home','away'] loop
    c := case when side = 'home' then g.home_crew else g.away_crew end;
    continue when c is null;
    select r.user_id into cap from tournament_roster r left join crew_members m on m.user_id = r.user_id and m.crew_id = c
      where r.tournament_id = g.tournament_id and r.crew_id = c and r.waiver_accepted_at is not null
      order by r.captain desc, (m.role = 'captain') desc nulls last, r.added_at limit 1;
    insert into game_players (game_id, user_id, side, captain, checked_in_at)
    select p_game, r.user_id, side, r.user_id = cap, r.checked_in_at
    from tournament_roster r where r.tournament_id = g.tournament_id and r.crew_id = c and r.waiver_accepted_at is not null
    on conflict (game_id, user_id) do nothing;
  end loop;
end $$;

-- crews register only for crew events; drafted events start only after the draft
create or replace function public.register_crew(p_t uuid, p_users uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := my_crew();
begin
  if (select entry from tournaments where id = p_t) = 'draft' then raise exception 'Teams for this event are drafted. Enter the draft instead.'; end if;
  if c is null or not is_crew_captain(c) then raise exception 'Your crew captain registers the crew.'; end if;
  if (select invite_only from tournaments where id = p_t) then raise exception 'This event is invite only.'; end if;
  perform _register_roster(p_t, c, p_users);
end $$;

create or replace function public.staff_register_crew(p_t uuid, p_crew uuid, p_users uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  if (select entry from tournaments where id = p_t) = 'draft' then raise exception 'Teams for this event are drafted.'; end if;
  perform _register_roster(p_t, p_crew, p_users);
end $$;

create or replace function public.withdraw_crew(p_t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c uuid := my_crew();
begin
  if (select entry from tournaments where id = p_t) = 'draft' then raise exception 'Drafted teams can''t withdraw. Talk to Venze.'; end if;
  if c is null or not is_crew_captain(c) then raise exception 'Only your captain can withdraw the crew.'; end if;
  if (select status from tournaments where id = p_t) <> 'registration' then raise exception 'The event has started.'; end if;
  delete from tournament_roster where tournament_id = p_t and crew_id = c;
  delete from tournament_entries where tournament_id = p_t and crew_id = c;
end $$;

create or replace function public.start_event_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'bracket' and old.status = 'registration' and new.entry = 'draft' and new.draft_state <> 'done' then
    raise exception 'Finish the draft before starting the event.'; end if;
  return new;
end $$;
drop trigger if exists start_event_guard on public.tournaments;
create trigger start_event_guard before update of status on public.tournaments for each row execute function public.start_event_guard();

-- the public event page also says how teams form
create or replace function public.public_event(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'slug', t.slug, 'prize', t.prize, 'description', t.description, 'format', t.format,
    'structure', t.structure, 'size', t.size, 'status', t.status, 'kickoff_at', t.kickoff_at, 'closes_at', t.registration_closes_at,
    'min_age', t.min_age, 'entry', t.entry, 'draft_at', t.draft_at, 'draft_state', t.draft_state,
    'pool', (select count(*) from draft_pool where tournament_id = t.id),
    'venue', jsonb_build_object('name', c.name, 'note', t.venue_note, 'lat', c.lat, 'lng', c.lng),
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

-- a missed clock is also caught by the 5-minute job if nobody is watching
create or replace function public.finalize_due() returns int
language plpgsql security definer set search_path = public as $$
declare g record; r score_reports; n int := 0;
begin
  for g in select id from tournaments where entry = 'draft' and draft_state = 'live' and pick_deadline < now() loop
    perform draft_tick(g.id); n := n + 1;
  end loop;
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

revoke all on function public.draft_board(text) from public;
grant execute on function public.draft_board(text) to anon, authenticated;
revoke all on function public.draft_tick(uuid) from public;
grant execute on function public.draft_tick(uuid) to anon, authenticated;
revoke execute on function public._draft_team(uuid, int) from public, anon, authenticated;
revoke execute on function public._draft_take(uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.start_event_guard() from public, anon, authenticated;
revoke execute on function public.staff_create_draft_event(text,text,text,uuid,timestamptz,timestamptz,text,text,text,int,int,int) from public, anon;
grant execute on function public.staff_create_draft_event(text,text,text,uuid,timestamptz,timestamptz,text,text,text,int,int,int) to authenticated;
revoke execute on function public.enter_draft(uuid, text, text, boolean) from public, anon;
grant execute on function public.enter_draft(uuid, text, text, boolean) to authenticated;
revoke execute on function public.leave_draft(uuid) from public, anon;
grant execute on function public.leave_draft(uuid) to authenticated;
revoke execute on function public.staff_add_draft_team(uuid, uuid, text, text) from public, anon;
grant execute on function public.staff_add_draft_team(uuid, uuid, text, text) to authenticated;
revoke execute on function public.staff_remove_draft_team(uuid, uuid) from public, anon;
grant execute on function public.staff_remove_draft_team(uuid, uuid) to authenticated;
revoke execute on function public.start_draft(uuid) from public, anon;
grant execute on function public.start_draft(uuid) to authenticated;
revoke execute on function public.draft_pick(uuid, uuid) from public, anon;
grant execute on function public.draft_pick(uuid, uuid) to authenticated;
revoke execute on function public._seat(uuid) from public, anon, authenticated;
