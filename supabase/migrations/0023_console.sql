-- 0023 · Backend console (/admin): the numbers on the overview, staff-set suspensions, managing who is staff,
-- and an audit log of what staff do. Everything here checks is_staff() itself; players can't call any of it.

create table if not exists public.staff_audit (
  id bigint generated always as identity primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  target uuid,
  detail text,
  created_at timestamptz not null default now()
);
alter table public.staff_audit enable row level security;
drop policy if exists staff_audit_read on public.staff_audit;
create policy staff_audit_read on public.staff_audit for select to authenticated using (public.is_staff());
-- no write policies: only the functions below add rows, and nobody edits or deletes them
create index if not exists staff_audit_recent on public.staff_audit (created_at desc);

create or replace function public.staff_log(p_action text, p_target uuid, p_detail text default null) returns void
language sql security definer set search_path = public as $$
  insert into staff_audit (actor, action, target, detail) values (auth.uid(), p_action, p_target, left(p_detail, 300));
$$;
revoke execute on function public.staff_log(text, uuid, text) from public, anon, authenticated;

-- the overview: one call, every number on the first screen
create or replace function public.staff_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  select jsonb_build_object(
    'players', (select count(*) from profiles),
    'players_7d', (select count(*) from profiles where created_at > now() - interval '7 days'),
    'players_30d', (select count(*) from profiles where created_at > now() - interval '30 days'),
    'minors', (select count(*) from profiles where is_minor),
    'verified', (select count(*) from player_stats where verified),
    'suspended', (select count(*) from player_stats where suspended_until > now()),
    'games_upcoming', (select count(*) from games where starts_at > now() and status = 'scheduled'),
    'games_7d', (select count(*) from games where starts_at between now() - interval '7 days' and now() and status <> 'cancelled'),
    'games_paid_30d', (select count(*) from games where starts_at > now() - interval '30 days' and coalesce(cost_total, 0) > 0),
    'games_free_30d', (select count(*) from games where starts_at > now() - interval '30 days' and coalesce(cost_total, 0) = 0),
    'courts', (select count(*) from courts),
    'crews', (select count(*) from crews),
    'posts_7d', (select count(*) from posts where created_at > now() - interval '7 days'),
    'reports_open', (select count(*) from reports where handled_at is null and coalesce(source, 'user') <> 'ai'),
    'held_open', (select count(*) from reports where handled_at is null and source = 'ai'),
    'disputes_open', (select count(*) from disputes where resolved_at is null),
    'by_country', (select coalesce(jsonb_agg(jsonb_build_object('country', c,
        'players', (select count(*) from profiles p where p.country = c),
        'games_30d', (select count(*) from games g where g.country = c and g.starts_at > now() - interval '30 days'),
        'courts', (select count(*) from courts k where k.country = c),
        'crews', (select count(*) from crews w where w.country = c)) order by c), '[]')
      from unnest(array['PE','US','CO','BR','SV']) c),
    'signups', (select jsonb_agg(jsonb_build_object('day', d::date, 'n',
        (select count(*) from profiles p where p.created_at >= d and p.created_at < d + interval '1 day')) order by d)
      from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') d)
  ) into r;
  return r;
end $$;

-- suspensions set by staff (separate from the automatic one for no-shows)
create or replace function public.staff_suspend(p_user uuid, p_days int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  if p_days is null or p_days < 1 or p_days > 365 then raise exception 'Elige entre 1 y 365 días.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Escribe el motivo.'; end if;
  if p_user = auth.uid() then raise exception 'No puedes suspenderte a ti mismo.'; end if;
  update player_stats set suspended_until = now() + make_interval(days => p_days), suspensions = suspensions + 1 where user_id = p_user;
  if not found then raise exception 'Ese jugador no existe.'; end if;
  perform notify(p_user, 'admin', 'Cuenta suspendida ' || p_days || ' días', trim(p_reason), '/me');
  perform staff_log('suspend', p_user, p_days || ' días · ' || trim(p_reason));
end $$;

create or replace function public.staff_lift_suspension(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  update player_stats set suspended_until = null where user_id = p_user and suspended_until > now();
  if not found then raise exception 'Ese jugador no está suspendido.'; end if;
  perform notify(p_user, 'admin', 'Suspensión levantada', 'Ya puedes volver a jugar.', '/me');
  perform staff_log('unsuspend', p_user, null);
end $$;

-- the same two staff tools as before, now written to the log
create or replace function public.staff_set_verified(u uuid, v boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  update player_stats set verified = v where user_id = u;
  perform staff_log(case when v then 'verify' else 'unverify' end, u, null);
end $$;

create or replace function public.staff_invite_platinum(u uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  insert into platinum_invites (user_id, invited_by) values (u, auth.uid()) on conflict do nothing;
  perform notify(u, 'platinum', 'You''re invited to The League', 'Venze invited you to Platinum.', '/league/invite');
  perform staff_log('invite_major', u, null);
end $$;

-- who is staff, and adding or removing them (never the last one)
create or replace function public.staff_members() returns table (user_id uuid, handle text, display_name text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  return query select s.user_id, p.handle, p.display_name from staff s left join profiles p on p.id = s.user_id order by p.handle;
end $$;

create or replace function public.staff_add(p_handle text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  select id into u from profiles where handle = lower(trim(both '@ ' from coalesce(p_handle, '')));
  if u is null then raise exception 'No hay ningún jugador con ese usuario.'; end if;
  if (select is_minor from profiles where id = u) then raise exception 'Un menor de edad no puede ser del equipo.'; end if;
  insert into staff (user_id) values (u) on conflict do nothing;
  perform staff_log('staff_add', u, null);
end $$;

create or replace function public.staff_remove(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Solo el equipo de Venze.'; end if;
  if (select count(*) from staff) <= 1 then raise exception 'Venze necesita al menos una persona en el equipo.'; end if;
  delete from staff where user_id = p_user;
  if not found then raise exception 'Esa persona no es del equipo.'; end if;
  perform staff_log('staff_remove', p_user, null);
end $$;

revoke execute on function public.staff_overview() from public, anon;
revoke execute on function public.staff_suspend(uuid, int, text) from public, anon;
revoke execute on function public.staff_lift_suspension(uuid) from public, anon;
revoke execute on function public.staff_members() from public, anon;
revoke execute on function public.staff_add(text) from public, anon;
revoke execute on function public.staff_remove(uuid) from public, anon;
grant execute on function public.staff_overview(), public.staff_suspend(uuid, int, text), public.staff_lift_suspension(uuid),
  public.staff_members(), public.staff_add(text), public.staff_remove(uuid) to authenticated;
