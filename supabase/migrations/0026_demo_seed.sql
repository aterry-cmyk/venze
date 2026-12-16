-- 0026 · Sample content for the demo world (see 0025). Everything made here is flagged demo, so real players never
-- see it. `select public.demo_seed();` wipes the demo world and builds it again with dates around today, so the
-- demo never looks stale. Only the database owner can run it.
-- The demo players' sign-ins (auth.users rows with ids de000000-…-0001 to -0016) are created separately, once;
-- the demo login's password is never stored in this repository.

create or replace function public.demo_id(n int) returns uuid language sql immutable as $$
  select ('de000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;

create or replace function public.demo_seed() returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := demo_id(1);
  media text := demo_id(1)::text || '/demo/';
  today timestamptz := date_trunc('day', now() at time zone 'America/Lima') at time zone 'America/Lima';
  c_pardo uuid; c_golazo uuid; c_andes uuid; c_losa uuid; c_barranco uuid; c_lince uuid;
  k_hlc uuid; k_bfc uuid; k_sur uuid;
  g1 uuid; g2 uuid; g3 uuid; g4 uuid; g5 uuid; g6 uuid; p1 uuid; p2 uuid; p3 uuid;
  t1 uuid; po uuid; n int;
  season int := (select id from seasons where now()::date between starts_on and ends_on order by id limit 1);
begin
  if auth.uid() is not null then raise exception 'Solo el dueño de la base de datos.'; end if;
  select count(*) into n from auth.users where id in (select demo_id(x) from generate_series(1, 16) x);
  if n < 16 then raise exception 'Faltan las cuentas demo (hay % de 16).', n; end if;

  -- ── wipe the demo world (only rows flagged demo, only the demo ids) ──
  delete from posts where demo;
  delete from tournaments where demo;
  delete from games where demo;
  delete from crews where demo;
  delete from courts where demo;
  delete from profiles where demo and id in (select demo_id(x) from generate_series(1, 16) x);

  -- ── players (Lima). Names are made up; the app shows a DEMO strip on every screen ──
  insert into profiles (id, handle, display_name, position, foot, area, bio, country, state, fav_club, fav_national, category, play_areas, onboarded_at, demo, created_at)
  select demo_id(x.n), x.h, x.d, x.pos, x.foot, x.area, x.bio, 'PE', 'LMA', x.club, 'sel-peru', x.cat, array[x.area], now() - (x.n * 3 || ' days')::interval, true, now() - (x.n * 3 || ' days')::interval
  from (values
    (1,  'demo',        'Diego Rojas',      'MF', 'right', 'Miraflores',  'Volante. Juego martes y jueves en la noche.', 'alianza-lima',     'amateur'),
    (2,  'bruno.s',     'Bruno Salas',      'FW', 'right', 'Santiago de Surco', 'Delantero, pegada fuerte.',      'universitario',    'amateur'),
    (3,  'lu_paredes',  'Lucía Paredes',    'MF', 'left',  'Miraflores',  'Zurda. Futsal y 7v7.',                     'sporting-cristal', 'semipro'),
    (4,  'andresq',     'Andrés Quispe',    'DF', 'right', 'San Borja',   null,                                        'alianza-lima',     'amateur'),
    (5,  'kevin_9',     'Kevin Huamán',     'FW', 'right', 'Surquillo',   'El 9 del barrio.',                          'alianza-lima',     'amateur'),
    (6,  'renzo.gk',    'Renzo Castillo',   'GK', 'right', 'Miraflores',  'Arquero. Atajo penales.',                   'universitario',    'amateur'),
    (7,  'mateod',      'Mateo Díaz',       'MF', 'both',  'Barranco',    null,                                        'sporting-cristal', 'beginner'),
    (8,  'sebas_f',     'Sebastián Flores', 'DF', 'right', 'Santiago de Surco', 'Capitán de Surco United.',        'universitario',    'semipro'),
    (9,  'carlam',      'Carla Mendoza',    'FW', 'right', 'San Isidro',  'Velocidad por banda.',                      'alianza-lima',     'amateur'),
    (10, 'joaco.v',     'Joaquín Vargas',   'MF', 'left',  'Lince',       null,                                        'sporting-cristal', 'amateur'),
    (11, 'pierochavez', 'Piero Chávez',     'DF', 'right', 'Jesús María', null,                                        'universitario',    'beginner'),
    (12, 'gonza_r',     'Gonzalo Ramos',    'GK', 'right', 'Santiago de Surco', null,                              'alianza-lima',     'amateur'),
    (13, 'vale.soto',   'Valeria Soto',     'MF', 'right', 'Barranco',    'Capitana de Barranco FC.',                  'sporting-cristal', 'semipro'),
    (14, 'fabi.torres', 'Fabián Torres',    'FW', 'left',  'La Molina',   null,                                        'universitario',    'amateur'),
    (15, 'lucho_c',     'Luis Campos',      'DF', 'right', 'Chorrillos',  null,                                        'alianza-lima',     'beginner'),
    (16, 'nico.ag',     'Nicolás Aguilar',  'MF', 'right', 'San Miguel',  null,                                        'universitario',    'amateur')
  ) x(n, h, d, pos, foot, area, bio, club, cat);

  insert into profiles_private (id, birth_date)
  select demo_id(x), date '1994-01-01' + (x * 211) from generate_series(1, 16) x;

  -- points, games, wins, MVPs: levels come from the points, as the rules engine would set them
  insert into player_stats (user_id, points, level, games, wins, draws, losses, mvps, fair_play, verified)
  select demo_id(x.n), x.pts, level_for_points(x.pts), x.g, x.w, x.dr, x.g - x.w - x.dr, x.mvp, x.fp, x.ver
  from (values
    (1, 2450, 23, 13, 3, 4, 96, false), (2, 5200, 48, 29, 6, 11, 98, true), (3, 4380, 41, 24, 5, 9, 100, true),
    (4, 1780, 19, 9, 3, 1, 94, false),  (5, 3120, 31, 17, 4, 6, 92, false), (6, 2890, 27, 15, 4, 3, 100, false),
    (7, 640, 8, 3, 1, 0, 100, false),   (8, 6150, 57, 33, 8, 14, 97, true), (9, 2210, 22, 11, 3, 5, 99, false),
    (10, 1530, 16, 8, 2, 2, 95, false), (11, 420, 5, 2, 1, 0, 100, false),  (12, 3540, 35, 19, 5, 2, 96, false),
    (13, 4870, 44, 27, 5, 12, 100, true), (14, 1960, 20, 10, 2, 3, 90, false), (15, 880, 10, 4, 2, 1, 100, false),
    (16, 1240, 14, 6, 3, 2, 98, false)
  ) x(n, pts, g, w, dr, mvp, fp, ver);

  -- the demo login's points over the last eight weeks (the profile's performance chart)
  insert into points_ledger (user_id, amount, kind, created_at)
  select me, case when i % 4 = 0 then 60 else 30 end, case when i % 4 = 0 then 'mvp' when i % 2 = 0 then 'win' else 'played' end,
         now() - ((i * 2 + (i % 3)) || ' days')::interval - interval '3 hours'
  from generate_series(1, 26) i;

  if season is not null then
    insert into season_points (season_id, user_id, points)
    select season, demo_id(x), (select points from player_stats where user_id = demo_id(x)) / 3 + x * 7 from generate_series(1, 16) x;
  end if;

  -- ── courts (made-up names, real districts, approximate positions) ──
  insert into courts (name, lat, lng, surface, lit, district, kind, price_hour, contact, address, sizes, verified, verified_at, source, country, state, added_by)
  values ('Arena Pardo', -12.1185, -77.0335, 'turf', true, 'Miraflores', 'paid', 120, '900 000 001 (demo)', 'Av. Ejemplo 120, Miraflores', array['5v5','7v7'], true, now(), 'player', 'PE', 'LMA', demo_id(8))
  returning id into c_pardo;
  insert into courts (name, lat, lng, surface, lit, district, kind, price_hour, contact, address, sizes, verified, verified_at, source, country, state, added_by)
  values ('Cancha El Golazo', -12.1395, -76.9935, 'turf', true, 'Santiago de Surco', 'paid', 100, '900 000 002 (demo)', 'Jr. Muestra 455, Surco', array['5v5','7v7'], true, now(), 'player', 'PE', 'LMA', demo_id(8))
  returning id into c_golazo;
  insert into courts (name, lat, lng, surface, lit, district, kind, price_hour, contact, address, sizes, verified, verified_at, source, country, state, added_by)
  values ('Complejo Los Andes', -12.0935, -77.0015, 'grass', true, 'San Borja', 'paid', 300, '900 000 003 (demo)', 'Av. Demo 900, San Borja', array['7v7','11v11'], true, now(), 'player', 'PE', 'LMA', demo_id(12))
  returning id into c_andes;
  insert into courts (name, lat, lng, surface, lit, district, kind, sizes, source, country, state, added_by)
  values ('Losa Vecinal Miraflores', -12.1265, -77.0255, 'concrete', true, 'Miraflores', 'free', array['5v5'], 'player', 'PE', 'LMA', demo_id(1))
  returning id into c_losa;
  insert into courts (name, lat, lng, surface, lit, district, kind, sizes, source, country, state, added_by)
  values ('Losa Municipal Barranco', -12.1475, -77.0205, 'concrete', false, 'Barranco', 'free', array['5v5','7v7'], 'player', 'PE', 'LMA', demo_id(13))
  returning id into c_barranco;
  insert into courts (name, lat, lng, surface, lit, district, kind, price_hour, contact, address, sizes, verified, verified_at, source, country, state, added_by)
  values ('Futsal Center Lince', -12.0855, -77.0365, 'futsal', true, 'Lince', 'paid', 90, '900 000 004 (demo)', 'Calle Prueba 77, Lince', array['5v5'], false, null, 'player', 'PE', 'LMA', demo_id(10))
  returning id into c_lince;

  -- ── teams ──
  insert into crews (name, tag, area, created_by, country, state) values ('Halcones de Miraflores', 'HLC', 'Miraflores', me, 'PE', 'LMA') returning id into k_hlc;
  insert into crews (name, tag, area, created_by, country, state) values ('Barranco FC', 'BFC', 'Barranco', demo_id(13), 'PE', 'LMA') returning id into k_bfc;
  insert into crews (name, tag, area, created_by, country, state) values ('Surco United', 'SUR', 'Santiago de Surco', demo_id(8), 'PE', 'LMA') returning id into k_sur;
  insert into crew_members (crew_id, user_id, role, joined_at) values
    (k_hlc, me, 'captain', now() - interval '40 days'), (k_hlc, demo_id(2), 'member', now() - interval '38 days'), (k_hlc, demo_id(3), 'member', now() - interval '30 days'),
    (k_hlc, demo_id(5), 'member', now() - interval '25 days'), (k_hlc, demo_id(6), 'member', now() - interval '20 days'), (k_hlc, demo_id(4), 'member', now() - interval '12 days'),
    (k_bfc, demo_id(13), 'captain', now() - interval '50 days'), (k_bfc, demo_id(7), 'member', now() - interval '45 days'), (k_bfc, demo_id(9), 'member', now() - interval '33 days'),
    (k_bfc, demo_id(10), 'member', now() - interval '21 days'), (k_bfc, demo_id(15), 'member', now() - interval '9 days'),
    (k_sur, demo_id(8), 'captain', now() - interval '60 days'), (k_sur, demo_id(12), 'member', now() - interval '55 days'), (k_sur, demo_id(14), 'member', now() - interval '35 days'),
    (k_sur, demo_id(11), 'member', now() - interval '15 days'), (k_sur, demo_id(16), 'member', now() - interval '6 days');

  -- ── games coming up ──
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, notes, created_by, home_crew)
  values ('5v5', true, c_pardo, today + interval '1 day 20 hours', 60, 120, 'Pichanga de la semana. Traer polo oscuro y claro.', me, k_hlc) returning id into g1;
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, notes, created_by)
  values ('7v7', true, c_golazo, today + interval '2 days 19 hours', 60, 140, 'Faltan 5. Nivel intermedio.', demo_id(8)) returning id into g2;
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, notes, created_by)
  values ('5v5', false, c_barranco, today + interval '3 days 10 hours', 90, null, 'Gratis, solo para jugar. Todos bienvenidos.', demo_id(13)) returning id into g3;
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, notes, created_by)
  values ('5v5', true, c_lince, today + interval '5 days 21 hours', 60, 90, null, demo_id(10)) returning id into g4;
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, notes, created_by)
  values ('11v11', true, c_andes, today + interval '6 days 16 hours', 120, 300, 'Partido grande, 11 contra 11. Árbitro incluido en el costo.', demo_id(12)) returning id into g5;
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, notes, created_by)
  values ('1v1', true, c_losa, today + interval '4 days 18 hours', 30, null, 'Duelo 1v1, el que pierde invita la chicha.', demo_id(5)) returning id into g6;

  insert into game_private (game_id, pay_to) values (g1, 'Yape 900 000 001 (demo)'), (g2, 'Plin 900 000 002 (demo)'), (g4, 'Yape 900 000 004 (demo)'), (g5, 'Yape 900 000 003 (demo)');

  insert into game_players (game_id, user_id, side, captain, paid) values
    (g1, me, 'home', true, true), (g1, demo_id(2), 'home', false, true), (g1, demo_id(3), 'home', false, true), (g1, demo_id(5), 'home', false, false), (g1, demo_id(6), 'home', false, true),
    (g1, demo_id(4), 'away', true, true), (g1, demo_id(9), 'away', false, false), (g1, demo_id(14), 'away', false, false),
    (g2, demo_id(8), 'home', true, true), (g2, demo_id(12), 'home', false, true), (g2, demo_id(11), 'home', false, false), (g2, demo_id(16), 'home', false, true),
    (g2, demo_id(14), 'away', true, false), (g2, demo_id(10), 'away', false, false), (g2, demo_id(15), 'away', false, true), (g2, demo_id(7), 'away', false, false), (g2, demo_id(9), 'away', false, false),
    (g3, demo_id(13), 'home', true, false), (g3, demo_id(7), 'home', false, false), (g3, demo_id(15), 'home', false, false), (g3, demo_id(11), 'away', false, false), (g3, demo_id(16), 'away', false, false), (g3, demo_id(10), 'away', false, false),
    (g4, demo_id(10), 'home', true, true), (g4, demo_id(3), 'home', false, false), (g4, demo_id(9), 'away', false, false), (g4, demo_id(13), 'away', false, true),
    (g5, demo_id(12), 'home', true, true), (g5, demo_id(8), 'home', false, true), (g5, demo_id(14), 'home', false, false), (g5, demo_id(11), 'home', false, false), (g5, demo_id(16), 'home', false, true),
    (g5, demo_id(2), 'home', false, false), (g5, demo_id(4), 'home', false, true),
    (g5, demo_id(13), 'away', true, true), (g5, demo_id(7), 'away', false, false), (g5, demo_id(9), 'away', false, true), (g5, demo_id(10), 'away', false, false),
    (g5, demo_id(15), 'away', false, false), (g5, demo_id(5), 'away', false, true), (g5, demo_id(6), 'away', false, false),
    (g6, demo_id(5), 'home', true, false);

  -- ── games already played (the profile's recent games, MVP votes) ──
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, created_by, home_crew, status, home_score, away_score, winner, settled_at, first_report_at)
  values ('5v5', true, c_pardo, today - interval '6 days' + interval '20 hours', 60, 120, me, k_hlc, 'confirmed', 6, 4, 'home', now() - interval '5 days', now() - interval '6 days')
  returning id into p1;
  insert into games (mode, ranked, court_id, starts_at, duration_min, cost_total, created_by, status, home_score, away_score, winner, settled_at, first_report_at)
  values ('7v7', true, c_golazo, today - interval '9 days' + interval '19 hours', 60, 140, demo_id(8), 'confirmed', 3, 3, 'draw', now() - interval '8 days', now() - interval '9 days')
  returning id into p2;
  insert into games (mode, ranked, court_id, starts_at, duration_min, created_by, status, home_score, away_score, winner, settled_at, first_report_at)
  values ('5v5', true, c_barranco, today - interval '13 days' + interval '10 hours', 90, demo_id(13), 'confirmed', 2, 5, 'away', now() - interval '12 days', now() - interval '13 days')
  returning id into p3;
  insert into game_players (game_id, user_id, side, captain, paid, checked_in_at, check_in_distance_m)
  select g, demo_id(u), s, cap, true, (select starts_at from games where id = g) - interval '10 minutes', 20 + u * 3
  from (values
    (p1, 1, 'home', true), (p1, 2, 'home', false), (p1, 3, 'home', false), (p1, 5, 'home', false), (p1, 6, 'home', false),
    (p1, 4, 'away', true), (p1, 9, 'away', false), (p1, 14, 'away', false), (p1, 10, 'away', false), (p1, 12, 'away', false),
    (p2, 8, 'home', true), (p2, 1, 'home', false), (p2, 12, 'home', false), (p2, 11, 'home', false), (p2, 16, 'home', false), (p2, 2, 'home', false), (p2, 4, 'home', false),
    (p2, 13, 'away', true), (p2, 7, 'away', false), (p2, 9, 'away', false), (p2, 10, 'away', false), (p2, 15, 'away', false), (p2, 5, 'away', false), (p2, 6, 'away', false),
    (p3, 1, 'home', true), (p3, 3, 'home', false), (p3, 5, 'home', false), (p3, 6, 'home', false), (p3, 4, 'home', false),
    (p3, 13, 'away', true), (p3, 7, 'away', false), (p3, 9, 'away', false), (p3, 10, 'away', false), (p3, 15, 'away', false)
  ) x(g, u, s, cap);
  insert into game_votes (game_id, user_id, result, mvp) values
    (p1, demo_id(2), 'home', me), (p1, demo_id(3), 'home', me), (p1, demo_id(5), 'home', demo_id(3)), (p1, demo_id(4), 'home', me), (p1, demo_id(9), 'home', demo_id(2)),
    (p2, demo_id(8), 'draw', demo_id(13)), (p2, demo_id(13), 'draw', demo_id(8)), (p2, demo_id(1), 'draw', demo_id(13)),
    (p3, demo_id(13), 'away', demo_id(9)), (p3, demo_id(9), 'away', demo_id(13)), (p3, demo_id(3), 'away', demo_id(9));

  -- ── team chat and a game chat ──
  insert into messages (crew_id, user_id, body, created_at) values
    (k_hlc, demo_id(2), '¿Quién va al partido de la Arena Pardo?', now() - interval '26 hours'),
    (k_hlc, demo_id(3), 'Yo voy. Ya pagué mi parte.', now() - interval '25 hours'),
    (k_hlc, demo_id(6), 'Confirmado, llevo guantes nuevos 🧤', now() - interval '24 hours'),
    (k_hlc, me, 'Somos 5 de nuestro lado. Kevin, ¿te animas?', now() - interval '20 hours'),
    (k_hlc, demo_id(5), 'Voy, pero llego 10 min tarde por el tráfico.', now() - interval '18 hours'),
    (k_hlc, demo_id(4), 'Ojo que me pasé al otro lado para que estén parejos 😅', now() - interval '5 hours'),
    (k_hlc, demo_id(2), 'Jajaja traidor. Igual les ganamos.', now() - interval '4 hours'),
    (k_hlc, demo_id(3), 'Después del partido, ¿cevichito?', now() - interval '50 minutes');
  insert into messages (game_id, user_id, body, created_at) values
    (g1, demo_id(4), 'Nosotros vamos de blanco.', now() - interval '3 hours'),
    (g1, me, 'Listo, nosotros de negro. Faltan 2 en su lado.', now() - interval '2 hours');

  -- ── feed: photos and clips (files live in the demo login's media folder) ──
  alter table posts disable trigger guard_post;
  insert into posts (user_id, media_path, media_kind, caption, court_id, created_at, views) values
    (demo_id(2), media || 'clip-night.mp4', 'video', 'Golazo de media distancia en la Arena Pardo ⚽🔥', c_pardo, now() - interval '3 hours', 412),
    (demo_id(3), media || 'live.jpg', 'image', 'Pichanga al atardecer con los Halcones y amigos.', c_losa, now() - interval '9 hours', 233),
    (demo_id(13), media || 'palms.jpg', 'image', 'Domingo de losa en Barranco. Vengan la próxima, es gratis.', c_barranco, now() - interval '20 hours', 188),
    (demo_id(8), media || 'clip-rooftop.mp4', 'video', 'Así quedó la cancha después de la lluvia. Esta semana 7v7, faltan 5.', c_golazo, now() - interval '30 hours', 520),
    (me, media || 'welcome.jpg', 'image', 'Listo para la pichanga. ¿Quién se apunta?', c_pardo, now() - interval '2 days', 97),
    (demo_id(12), media || 'rooftop.jpg', 'image', 'Complejo Los Andes de noche. Esta semana 11v11.', c_andes, now() - interval '3 days', 310),
    (demo_id(10), media || 'court.jpg', 'image', 'Futsal en Lince, martes y jueves.', c_lince, now() - interval '4 days', 141),
    (demo_id(9), media || 'urban.jpg', 'image', 'Calentando antes del partido.', null, now() - interval '5 days', 175),
    (demo_id(5), media || 'night.jpg', 'image', 'Noche perfecta para jugar.', c_pardo, now() - interval '6 days', 264);
  alter table posts enable trigger guard_post;

  -- likes and comments (their notifications go to the demo players, as in the real app)
  insert into likes (post_id, user_id)
  select p.id, demo_id(u) from posts p cross join generate_series(1, 16) u
  where p.demo and p.user_id <> demo_id(u) and (hashtext(p.id::text || u) % 3) <> 0;
  select id into po from posts where demo and media_path like '%clip-night.mp4';
  insert into comments (post_id, user_id, body, created_at) values
    (po, demo_id(3), '¡Qué zurdazo! Bueno, derechazo 😂', now() - interval '2 hours'),
    (po, me, 'Ese gol se lo voy a recordar toda la semana.', now() - interval '90 minutes'),
    (po, demo_id(6), 'Yo estaba en el arco… sin comentarios.', now() - interval '1 hour');
  select id into po from posts where demo and media_path like '%welcome.jpg';
  insert into comments (post_id, user_id, body, created_at) values
    (po, demo_id(2), 'Ahí estaré.', now() - interval '40 hours'), (po, demo_id(5), 'Me apunto 🙌', now() - interval '38 hours');

  insert into follows (follower, followee)
  select demo_id(a), demo_id(b) from generate_series(1, 16) a, generate_series(1, 16) b
  where a <> b and (a = 1 and b in (2, 3, 8, 13) or b = 1 and a in (2, 3, 4, 5, 6, 9, 12) or (a + b) % 5 = 0);

  -- ── a tournament with three teams signed up ──
  insert into tournaments (name, mode, format, size, court_id, starts_on, status, created_by, description)
  values ('Copa Verano Miraflores', 'championship', '5v5', 4, c_pardo, (today + interval '12 days')::date, 'registration', demo_id(13),
          'Torneo de equipos 5v5. Inscripción abierta hasta completar 4 equipos.')
  returning id into t1;
  insert into tournament_entries (tournament_id, crew_id) values (t1, k_bfc), (t1, k_sur), (t1, k_hlc);

  -- ── trophies from the stats, and a few notifications for the demo login ──
  perform grant_achievements(demo_id(x)) from generate_series(1, 16) x;
  delete from notifications where user_id = me;
  insert into notifications (user_id, kind, title, body, link, created_at, read_at) values
    (me, 'game', 'Carla Mendoza se unió a tu partido', 'Arena Pardo · 5v5', '/games/' || g1, now() - interval '35 minutes', null),
    (me, 'game', 'Faltan 2 jugadores en tu partido', 'Comparte el enlace con tu equipo.', '/games/' || g1, now() - interval '3 hours', null),
    (me, 'event', 'Tu equipo quedó inscrito en la Copa Verano Miraflores', 'Empieza en 12 días.', '/championships/' || t1, now() - interval '1 day', now() - interval '20 hours'),
    (me, 'mvp', 'Fuiste el MVP del último partido', '+ puntos por MVP', '/games/' || p1, now() - interval '5 days', now() - interval '5 days');

  return 'demo: ' || (select count(*) from profiles where demo) || ' players, ' || (select count(*) from courts where demo) || ' courts, '
    || (select count(*) from games where demo) || ' games, ' || (select count(*) from posts where demo) || ' posts';
end $$;

revoke execute on function public.demo_seed() from public, anon, authenticated;
revoke execute on function public.demo_id(int) from public, anon;
