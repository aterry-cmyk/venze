-- 0032 · nearby_courts stays fast with tens of thousands of courts: it only measures the distance to courts inside a
-- box around the point (an index on lat/lng finds those), and asks whether the viewer is in the demo world once.
create index if not exists courts_lat_lng on public.courts (lat, lng);

create or replace function public.nearby_courts(p_lat double precision, p_lng double precision, p_km double precision default 15)
returns table(id uuid, name text, lat double precision, lng double precision, surface text, lit boolean, zone_id uuid, distance_m double precision, upcoming integer)
language sql stable security definer set search_path to 'public' as $$
  with v as (
    select viewer_demo() as demo,
      least(greatest(coalesce(p_km, 15), 0.1), 200) as km,
      greatest(cos(radians(p_lat)), 0.05) as k
  )
  select c.id, c.name, c.lat, c.lng, c.surface, c.lit, c.zone_id, distance_m(c.lat, c.lng, p_lat, p_lng) d,
    (select count(*)::int from games g where g.court_id = c.id and g.status = 'scheduled' and g.starts_at > now() - interval '2 hours')
  from courts c, v
  where c.lat between p_lat - v.km / 111.32 and p_lat + v.km / 111.32
    and c.lng between p_lng - v.km / (111.32 * v.k) and p_lng + v.km / (111.32 * v.k)
    and distance_m(c.lat, c.lng, p_lat, p_lng) <= v.km * 1000
    and c.demo = v.demo
  order by d limit 200
$$;
