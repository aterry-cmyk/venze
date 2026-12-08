-- The goals catalog (from Venze's rules) and the background job.

insert into public.goals (id, title, details, tier_min, points, level_up, sort) values
  ('juggle-25',      'Juggle 25 in a row',              'Feet only. One take, whole body in frame.', 0, 50, false, 10),
  ('weak-foot-50',   '50 weak-foot wall passes',        'In under 2 minutes. Show the timer or count out loud.', 0, 50, false, 20),
  ('crossbar-box',   'Hit the crossbar from the box',   'One clean hit from inside the box.', 0, 75, false, 30),
  ('juggle-100',     'Juggle 100 in a row',             'Feet, thighs and head allowed.', 25, 100, false, 40),
  ('cone-slalom',    'Cone slalom under 12 s',          '6 cones over 10 m, there and back, timer in shot.', 25, 75, false, 50),
  ('atw-3',          'Around the world ×3',             'Three in a row without the ball dropping.', 25, 150, false, 60),
  ('pens-5',         '5/5 penalties',                   'Against a keeper who dives. One take.', 25, 150, false, 70),
  ('top-corner-3',   'Top corner ×3 from the box',      'Three of five shots in the top corners.', 50, 200, false, 80),
  ('crossbar-10',    '10 crossbar hits in 10 minutes',  'Timer in shot.', 50, 250, false, 90),
  ('free-kick',      'Free kick into the top corner',   'Over a wall (mannequins or players).', 75, 400, false, 100),
  ('bicycle',        'Bicycle kick goal',               'Level goal: +1 level. One a week.', 0, 0, true, 200),
  ('olympic',        'Olympic goal',                    'Straight in from a corner. Level goal: +1 level.', 0, 0, true, 210),
  ('own-half',       'Goal from your own half',         'Film from behind the shot so the halfway line is in view. Level goal.', 0, 0, true, 220),
  ('team-20',        '20-touch team goal',              'Twenty passes then a goal, filmed end to end. Level goal.', 0, 0, true, 230)
on conflict (id) do update set title = excluded.title, details = excluded.details, tier_min = excluded.tier_min,
  points = excluded.points, level_up = excluded.level_up, sort = excluded.sort;

-- live chat and notifications
do $$ begin
  if exists(select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
  end if;
end $$;

-- every 5 minutes: auto-confirm results after 2 hours, close training sessions, expire empty games
do $$ begin
  if exists(select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'venze-finalize';
    perform cron.schedule('venze-finalize', '*/5 * * * *', 'select public.finalize_due()');
  end if;
end $$;
