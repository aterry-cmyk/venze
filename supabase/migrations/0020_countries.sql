-- 0020 · Four countries: Peru, the United States, Colombia and Brazil. Players, courts, teams and games now
-- carry a country and a state (departamento, state, estado); `area` / `district` stay the local name (a Lima
-- district, a city, a município). The lists of states and cities live in the app (lib/areas), which checks a
-- place before saving it. Additive: everything already in the database is Peru, in Lima or Callao.
-- New function parameters have defaults, so the app that is live keeps working.

alter table public.profiles add column if not exists country text not null default 'PE';
alter table public.profiles add column if not exists state text;
alter table public.courts add column if not exists country text not null default 'PE';
alter table public.courts add column if not exists state text;
alter table public.crews add column if not exists country text not null default 'PE';
alter table public.crews add column if not exists state text;
alter table public.games add column if not exists country text not null default 'PE';

do $$ begin
  alter table public.profiles drop constraint if exists profiles_country_check;
  alter table public.profiles add constraint profiles_country_check check (country in ('PE','US','CO','BR') and (state is null or state ~ '^[A-Z]{2,3}$'));
  alter table public.courts drop constraint if exists courts_country_check;
  alter table public.courts add constraint courts_country_check check (country in ('PE','US','CO','BR') and (state is null or state ~ '^[A-Z]{2,3}$'));
  alter table public.crews drop constraint if exists crews_country_check;
  alter table public.crews add constraint crews_country_check check (country in ('PE','US','CO','BR') and (state is null or state ~ '^[A-Z]{2,3}$'));
  alter table public.games drop constraint if exists games_country_check;
  alter table public.games add constraint games_country_check check (country in ('PE','US','CO','BR'));
end $$;

-- what's already here is Lima Metropolitana or Callao
create or replace function public._lima_state(a text) returns text language sql immutable as $$
  select case when a is null then null
    when a in ('Callao','Bellavista','Carmen de la Legua Reynoso','La Perla','La Punta','Ventanilla','Mi Perú') then 'CAL'
    else 'LMA' end
$$;
update public.profiles set state = public._lima_state(area) where state is null and country = 'PE' and area is not null;
update public.courts set state = public._lima_state(district) where state is null and country = 'PE' and district is not null;
update public.crews set state = public._lima_state(area) where state is null and country = 'PE' and area is not null;
drop function public._lima_state(text);

create index if not exists profiles_place on public.profiles (country, state, area);
create index if not exists courts_place on public.courts (country, state, district);

-- onboarding: the player's country and state (optional: the live app doesn't send them yet)
drop function if exists public.complete_onboarding(text, text, text, text, text, date);
create or replace function public.complete_onboarding(
  p_handle text, p_display_name text, p_position text, p_foot text, p_area text, p_birth_date date,
  p_country text default 'PE', p_state text default null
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
  if coalesce(p_country, 'PE') not in ('PE','US','CO','BR') then raise exception 'Elige tu país.'; end if;
  insert into profiles (id, handle, display_name, position, foot, area, is_minor, country, state)
  values (auth.uid(), h, trim(p_display_name), p_position, p_foot, nullif(trim(p_area), ''), age < 16, coalesce(p_country, 'PE'), nullif(trim(p_state), ''))
  on conflict (id) do update set handle = excluded.handle, display_name = excluded.display_name,
    position = excluded.position, foot = excluded.foot, area = excluded.area, is_minor = excluded.is_minor,
    country = excluded.country, state = excluded.state;
  insert into profiles_private (id, birth_date) values (auth.uid(), p_birth_date)
  on conflict (id) do update set birth_date = excluded.birth_date;
  insert into player_stats (user_id) values (auth.uid()) on conflict do nothing;
end $$;

-- a team: its country and state (defaults: its captain's)
drop function if exists public.create_crew(text, text, text, boolean);
create or replace function public.create_crew(p_name text, p_tag text, p_area text, p_open boolean, p_country text default null, p_state text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid; minor boolean; pc text; ps text;
begin
  select is_minor, country, state into minor, pc, ps from profiles where id = auth.uid();
  if minor is null then raise exception 'Finish your profile first.'; end if;
  if my_crew() is not null then raise exception 'Leave your crew before starting a new one.'; end if;
  if exists(select 1 from crews where lower(name) = lower(trim(p_name))) then raise exception 'That crew name is taken.'; end if;
  insert into crews (name, tag, area, open, youth, created_by, country, state)
  values (trim(p_name), upper(trim(p_tag)), nullif(trim(p_area), ''), coalesce(p_open, true), minor, auth.uid(), coalesce(p_country, pc), coalesce(nullif(trim(p_state), ''), ps))
  returning id into c;
  insert into crew_members (crew_id, user_id, role) values (c, auth.uid(), 'captain');
  return c;
end $$;

-- a court a player adds: where it is (defaults: the player's country and state)
drop function if exists public.add_court(text, double precision, double precision, text, boolean, text, text, numeric, text, text, text[]);
create or replace function public.add_court(
  p_name text, p_lat double precision, p_lng double precision, p_surface text, p_lit boolean,
  p_district text default null, p_kind text default 'free', p_price numeric default null, p_contact text default null, p_address text default null, p_sizes text[] default '{}',
  p_country text default null, p_state text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare z uuid; c uuid; pc text; ps text;
begin
  select country, state into pc, ps from profiles where id = auth.uid();
  if auth.uid() is null or pc is null then raise exception 'Completa tu perfil primero.'; end if;
  if exists(select 1 from courts where distance_m(lat, lng, p_lat, p_lng) < 60) then raise exception 'Ya hay una cancha en este lugar.'; end if;
  if (select count(*) from courts where added_by = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Puedes agregar 5 canchas al día.'; end if;
  if p_kind not in ('paid','free') then raise exception 'Indica si la cancha es pagada o gratis.'; end if;
  select id into z from zones where distance_m(lat, lng, p_lat, p_lng) <= radius_m order by distance_m(lat, lng, p_lat, p_lng) limit 1;
  if z is null then insert into zones (name, lat, lng) values (trim(p_name), p_lat, p_lng) returning id into z; end if;
  insert into courts (name, lat, lng, surface, lit, zone_id, added_by, district, kind, price_hour, contact, address, sizes, source, country, state)
  values (trim(p_name), p_lat, p_lng, coalesce(p_surface, 'turf'), coalesce(p_lit, false), z, auth.uid(), nullif(trim(p_district), ''),
          p_kind, case when p_kind = 'paid' then p_price end, nullif(trim(p_contact), ''), nullif(trim(p_address), ''), coalesce(p_sizes, '{}'), 'player',
          coalesce(p_country, pc), coalesce(nullif(trim(p_state), ''), ps))
  returning id into c;
  return c;
end $$;

drop function if exists public.staff_save_court(uuid, text, double precision, double precision, text, text, numeric, text, text, text[], text, boolean, text, boolean);
create or replace function public.staff_save_court(
  p_id uuid, p_name text, p_lat double precision, p_lng double precision, p_district text, p_kind text,
  p_price numeric, p_contact text, p_address text, p_sizes text[], p_surface text, p_lit boolean, p_place_id text, p_verified boolean,
  p_country text default null, p_state text default null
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
    insert into courts (name, lat, lng, surface, lit, zone_id, added_by, district, kind, price_hour, contact, address, sizes, place_id, source, verified, verified_at, country, state)
    values (trim(p_name), p_lat, p_lng, coalesce(p_surface, 'turf'), coalesce(p_lit, false), z, auth.uid(), p_district, p_kind,
            case when p_kind = 'paid' then p_price end, nullif(trim(p_contact), ''), nullif(trim(p_address), ''), coalesce(p_sizes, '{}'),
            p_place_id, case when p_place_id is null then 'staff' else 'google' end, coalesce(p_verified, false), case when p_verified then now() end,
            coalesce(p_country, 'PE'), nullif(trim(p_state), ''))
    returning id into c;
  else
    update courts set name = trim(p_name), lat = p_lat, lng = p_lng, district = p_district, kind = p_kind,
      price_hour = case when p_kind = 'paid' then p_price end, contact = nullif(trim(p_contact), ''), address = nullif(trim(p_address), ''),
      sizes = coalesce(p_sizes, '{}'), surface = coalesce(p_surface, surface), lit = coalesce(p_lit, lit),
      verified = coalesce(p_verified, verified), verified_at = case when p_verified and not verified then now() else verified_at end,
      country = coalesce(p_country, country), state = coalesce(nullif(trim(p_state), ''), state)
    where id = c;
    if not found then raise exception 'Cancha no encontrada.'; end if;
  end if;
  return c;
end $$;

-- a game's country: its court's, else its organizer's (prices and times follow it)
create or replace function public.game_country() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.country := coalesce((select country from courts where id = new.court_id), (select country from profiles where id = new.created_by), 'PE');
  return new;
end $$;
drop trigger if exists game_country on public.games;
create trigger game_country before insert on public.games for each row execute function public.game_country();
revoke execute on function public.game_country() from public, anon, authenticated;

-- season cups: the top 3 of each area, an area being a place in a state of a country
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
    for r in select x.user_id, x.country, x.state, x.area from (
        select sp.user_id, p.country, p.state, p.area, rank() over (partition by p.country, p.state, p.area order by sp.points desc) rk
        from season_points sp join profiles p on p.id = sp.user_id
        where sp.season_id = s.id and sp.points >= 300 and p.area is not null and not p.is_minor) x where x.rk <= 3 loop
      perform give_trophy(r.user_id, 'cup', 'cup:season:' || s.id || ':' || r.country || ':' || coalesce(r.state, '') || ':' || r.area,
        'Top 3 ' || r.area || ' · ' || s.name, null, s.id);
    end loop;
    update seasons set closed_at = now() where id = s.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.close_seasons() from public, anon, authenticated;

revoke execute on function public.add_court(text,double precision,double precision,text,boolean,text,text,numeric,text,text,text[],text,text) from public, anon;
grant execute on function public.add_court(text,double precision,double precision,text,boolean,text,text,numeric,text,text,text[],text,text) to authenticated;
revoke execute on function public.staff_save_court(uuid,text,double precision,double precision,text,text,numeric,text,text,text[],text,boolean,text,boolean,text,text) from public, anon;
grant execute on function public.staff_save_court(uuid,text,double precision,double precision,text,text,numeric,text,text,text[],text,boolean,text,boolean,text,text) to authenticated;
revoke execute on function public.complete_onboarding(text,text,text,text,text,date,text,text) from public, anon;
grant execute on function public.complete_onboarding(text,text,text,text,text,date,text,text) to authenticated;
revoke execute on function public.create_crew(text,text,text,boolean,text,text) from public, anon;
grant execute on function public.create_crew(text,text,text,boolean,text,text) to authenticated;
