-- 0022 · El Salvador: a fifth country. Places, clubs and the national team.
-- Districts are the 262 distritos of the 2024 reform (lib/areas/data/SV.json); states are the 14 departamentos (ISO 3166-2:SV).
do $$ begin
  alter table public.profiles drop constraint if exists profiles_country_check;
  alter table public.profiles add constraint profiles_country_check check (country in ('PE','US','CO','BR','SV') and (state is null or state ~ '^[A-Z]{2,3}$'));
  alter table public.courts drop constraint if exists courts_country_check;
  alter table public.courts add constraint courts_country_check check (country in ('PE','US','CO','BR','SV') and (state is null or state ~ '^[A-Z]{2,3}$'));
  alter table public.crews drop constraint if exists crews_country_check;
  alter table public.crews add constraint crews_country_check check (country in ('PE','US','CO','BR','SV') and (state is null or state ~ '^[A-Z]{2,3}$'));
  alter table public.games drop constraint if exists games_country_check;
  alter table public.games add constraint games_country_check check (country in ('PE','US','CO','BR','SV'));
end $$;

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
  if coalesce(p_country, 'PE') not in ('PE','US','CO','BR','SV') then raise exception 'Elige tu país.'; end if;
  insert into profiles (id, handle, display_name, position, foot, area, is_minor, country, state)
  values (auth.uid(), h, trim(p_display_name), p_position, p_foot, nullif(trim(p_area), ''), age < 16, coalesce(p_country, 'PE'), nullif(trim(p_state), ''))
  on conflict (id) do update set handle = excluded.handle, display_name = excluded.display_name,
    position = excluded.position, foot = excluded.foot, area = excluded.area, is_minor = excluded.is_minor,
    country = excluded.country, state = excluded.state;
  insert into profiles_private (id, birth_date) values (auth.uid(), p_birth_date)
  on conflict (id) do update set birth_date = excluded.birth_date;
  insert into player_stats (user_id) values (auth.uid()) on conflict do nothing;
end $$;

-- Well-known Salvadoran clubs (not a claim about this season's division) and the national team. Names only: no crests.
insert into public.teams (id, name, kind, country, league, sort) values
 ('alianza-sv','Alianza FC','club','SV','El Salvador',70), ('fas','CD FAS','club','SV','El Salvador',70),
 ('aguila','CD Águila','club','SV','El Salvador',70), ('firpo','CD Luis Ángel Firpo','club','SV','El Salvador',70),
 ('isidro-metapan','AD Isidro Metapán','club','SV','El Salvador',71), ('municipal-limeno','CD Municipal Limeño','club','SV','El Salvador',71),
 ('santa-tecla','Santa Tecla FC','club','SV','El Salvador',71), ('atletico-marte','Atlético Marte','club','SV','El Salvador',71),
 ('platense-sv','CD Platense','club','SV','El Salvador',72), ('dragon','CD Dragón','club','SV','El Salvador',72),
 ('jocoro','Jocoro FC','club','SV','El Salvador',72), ('hercules-sv','CD Hércules','club','SV','El Salvador',72)
on conflict (id) do nothing;
insert into public.teams (id, name, kind, country, league, color1, color2, sort) values
 ('sel-el-salvador','El Salvador','national','SV',null,'#0F47AF','#FFFFFF',12)
on conflict (id) do nothing;
