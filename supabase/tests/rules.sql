-- Venze rules and security tests. Runs as real signed-in players (role authenticated + JWT subject).
\set QUIET on
\o /dev/null
set client_min_messages = notice;

create schema if not exists t;
grant usage on schema t to authenticated, anon;

create or replace function t.uid(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create or replace function t.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', t.uid(n)::text, false) $$;
create or replace function t.eq(a anyelement, b anyelement, label text) returns void language plpgsql as $$
begin
  if a is distinct from b then raise exception 'FAIL %: got %, expected %', label, a, b; end if;
  raise notice 'ok  %', label;
end $$;
create or replace function t.fails(q text, msg text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm ilike '%' || msg || '%' then raise notice 'ok  % (refused: %)', label, sqlerrm; return; end if;
    raise exception 'FAIL %: wrong error: %', label, sqlerrm;
  end;
  raise exception 'FAIL %: was allowed', label;
end $$;
-- play a game: check in everyone named, then the given reporters report
create or replace function t.checkin(g uuid, players int[]) returns void language plpgsql as $$
declare n int;
begin
  foreach n in array players loop perform t.as_user(n); perform public.check_in(g, 40.7000, -74.0000); end loop;
end $$;
grant execute on all functions in schema t to authenticated, anon;

-- ── users: 1–20 adults, 21 is 14 years old, 22 is 12 ──
insert into auth.users (id, email) select t.uid(n), 'p' || n || '@test.local' from generate_series(1, 22) n;
insert into public.staff (user_id) values (t.uid(20));
grant select on all tables in schema public to anon;

set role authenticated;
select t.as_user(n), public.complete_onboarding('player' || n, 'Player ' || n, 'MF', 'right', 'Riverside', date '1998-05-01')
from generate_series(1, 20) n;
select t.as_user(21), public.complete_onboarding('kid21', 'Kid', 'FW', 'left', 'Riverside', (current_date - interval '14 years')::date);
select t.as_user(22), t.fails($$select public.complete_onboarding('kid22','Kid','FW','left','x',(current_date - interval '12 years')::date)$$, '13 or older', 'under-13 refused');
select t.as_user(2), t.fails($$select public.complete_onboarding('player1','X','MF','left','x','1990-01-01')$$, 'taken', 'username unique');
select t.as_user(21), t.eq((select is_minor from public.profiles where id = t.uid(21)), true, '14-year-old is a protected account');

-- ── levels ──
select t.eq(public.level_for_points(149), 0, 'LVL 0 at 149');
select t.eq(public.level_for_points(150), 1, 'LVL 1 at 150');
select t.eq(public.level_for_points(1500), 10, 'LVL 10 at 1,500');
select t.eq(public.level_for_points(1750), 11, 'Street starts at 1,750');
select t.eq(public.level_for_points(4000), 20, 'LVL 20 at 4,000');
select t.eq(public.level_for_points(7500), 30, 'LVL 30 at 7,500');
select t.eq(public.level_for_points(11000), 40, 'LVL 40 at 11,000');
select t.eq(public.level_for_points(16000), 50, 'LVL 50 at 16,000');
select t.eq(public.level_for_points(99999), 50, 'LVL caps at 50');
select t.eq(public.tier_for(10, false), 'rookie', 'tier rookie');
select t.eq(public.tier_for(11, false), 'street', 'tier street');
select t.eq(public.tier_for(25, false), 'pro', 'tier pro');
select t.eq(public.tier_for(35, false), 'elite', 'tier elite');
select t.eq(public.tier_for(45, false), 'legend', 'tier legend');
select t.eq(public.tier_for(50, true), 'major', 'tier major');

-- ── courts ──
select t.as_user(1);
select public.add_court('Riverside Cage', 40.7000, -74.0000, 'turf', true, 'Miraflores', 'paid', 120, '999 111 222', 'Av. Test 123', array['5v5','7v7']) is not null;
select t.eq((select kind || '/' || price_hour || '/' || district || '/' || verified from public.courts where name = 'Riverside Cage'), 'paid/120.00/Miraflores/false', 'a player''s court: paid, priced, not yet confirmed');
select t.fails($$select public.add_court('Same place', 40.70001, -74.00001, 'turf', true)$$, 'Ya hay una cancha', 'no duplicate courts');
select t.fails($$select public.add_court('Losa', 40.75, -74.05, 'concrete', false, 'Surco', 'maybe')$$, 'pagada o gratis', 'paid or free');
select public.add_court('Losa del parque', 40.76, -74.06, 'concrete', false, 'Surco', 'free', 50) is not null;
select t.eq((select price_hour from public.courts where name = 'Losa del parque'), null::numeric, 'a free court has no price');
select t.fails($$select public.staff_save_court(null, 'X', 1, 1, 'Surco', 'free', null, null, null, '{}', 'turf', false, null, true)$$, 'equipo de Venze', 'only staff publish courts');
update public.courts set verified = true where name = 'Losa del parque';
select t.eq((select verified from public.courts where name = 'Losa del parque'), false, 'players can''t mark a court confirmed');
select t.eq((select count(*)::int from public.zones), 2, 'a zone is made for each new area');

-- ── crews ──
select t.as_user(1), public.create_crew('Night Shift', 'NS', 'Riverside', true);
select t.as_user(6), public.create_crew('North Block', 'NB', 'North', true);
select t.as_user(11), public.create_crew('Kings Court', 'KC', 'East', true);
select t.as_user(15), public.create_crew('Sandline', 'SL', 'Beach', true);
select t.as_user(n), public.request_crew((select id from public.crews where tag = 'NS')) from generate_series(2, 5) n;
select t.as_user(n), public.request_crew((select id from public.crews where tag = 'NB')) from generate_series(7, 10) n;
select t.as_user(n), public.request_crew((select id from public.crews where tag = 'KC')) from generate_series(12, 14) n;
select t.as_user(n), public.request_crew((select id from public.crews where tag = 'SL')) from generate_series(16, 18) n;
select t.as_user(21), t.fails($$select public.request_crew((select id from public.crews where tag = 'NS'))$$, '16 and older', 'minor can''t join an adult crew');
select t.as_user(2), t.fails($$select public.answer_crew_request((select id from public.crews where tag='NS'), t.uid(3), true)$$, 'Only a captain', 'members can''t accept requests');
select t.as_user(1), public.answer_crew_request((select id from public.crews where tag = 'NS'), t.uid(n), true) from generate_series(2, 5) n;
select t.as_user(6), public.answer_crew_request((select id from public.crews where tag = 'NB'), t.uid(n), true) from generate_series(7, 10) n;
select t.as_user(11), public.answer_crew_request((select id from public.crews where tag = 'KC'), t.uid(n), true) from generate_series(12, 14) n;
select t.as_user(15), public.answer_crew_request((select id from public.crews where tag = 'SL'), t.uid(n), true) from generate_series(16, 18) n;
select t.eq((select count(*)::int from public.crew_members where crew_id = (select id from public.crews where tag = 'NS')), 5, 'Night Shift has 5');

-- ── mode unlocks ──
select t.as_user(1);
select t.fails($$select public.create_game('penalties', true, (select id from public.courts limit 1), now() + interval '5 min', 60, 0, 100)$$, 'nivel 11', 'penalties locked until Street');
select t.fails($$select public.create_game('league', true, (select id from public.courts limit 1), now() + interval '5 min', 60, 0, 100)$$, 'nivel 1000', 'league locked until Platinum');

-- ── a pichanga between two teams: cost split, private Yape, check-in, vote ──
create temp table g1 as select public.create_game('3v3', true, (select id from public.courts limit 1), now() + interval '5 min', 60, 0, 100,
  (select id from public.crews where tag = 'NS'), (select id from public.crews where tag = 'NB'), null, 60, 'Yape 999 111 222') id;
grant select on g1 to authenticated;
select t.eq((select cost_total from public.games where id = (select id from g1)), 60.00::numeric, 'court cost saved');
select t.as_user(n), public.join_crew_side((select id from g1)) from unnest(array[2, 3, 6, 7, 8]) n;
select t.as_user(4), t.fails($$select public.join_crew_side((select id from g1))$$, 'side is full', 'side capacity');
select t.as_user(19), t.fails($$select public.join_game((select id from g1), 'scorekeeper')$$, 'votan', 'no scorekeepers: players vote');
select t.eq((select count(*)::int from public.game_private where game_id = (select id from g1)), 0, 'Yape number hidden from outsiders');
select t.as_user(2), t.eq((select pay_to from public.game_private where game_id = (select id from g1)), 'Yape 999 111 222', 'players see the Yape number');
select t.fails($$select public.set_paid((select id from g1), t.uid(3), true)$$, 'lleva el partido', 'only the organizer marks payments');
select t.as_user(1), public.set_paid((select id from g1), t.uid(2), true);
select t.eq((select paid from public.game_players where game_id = (select id from g1) and user_id = t.uid(2)), true, 'organizer marks who paid');
select t.as_user(2), t.fails($$select public.check_in((select id from g1), 40.71, -74.0)$$, 'from the court', 'check-in needs you at the court');
select t.checkin((select id from g1), array[1, 2, 3, 6, 7, 8]);
select t.eq((select check_in_distance_m from public.game_players where game_id = (select id from g1) and user_id = t.uid(1)), 0, 'only the distance is stored');
select t.as_user(1), t.fails($$select public.vote_result((select id from g1), 'home', t.uid(2))$$, 'termine', 'no vote before the end');
-- cheating: write points, stats or results directly
select t.fails($$insert into public.points_ledger (user_id, amount, kind) values (t.uid(2), 9999, 'admin')$$, 'row-level security', 'can''t write points');
select t.fails($$select public.award(t.uid(2), 9999, 'admin')$$, 'permission denied', 'can''t call award');
update public.player_stats set points = 99999 where user_id = t.uid(2);
select t.eq((select points from public.player_stats where user_id = t.uid(2)), 0, 'can''t edit own stats');
update public.games set status = 'confirmed', winner = 'home' where id = (select id from g1);
select t.eq((select status from public.games where id = (select id from g1)), 'scheduled', 'can''t edit a game');
select t.fails($$select public.settle_game((select id from g1))$$, 'permission denied', 'can''t settle a game');
reset role; update public.games set starts_at = now() - interval '60 min' where id = (select id from g1); set role authenticated;
select t.as_user(1), t.fails($$select public.report_score((select id from g1), 3, 1)$$, 'votan', 'pichangas aren''t reported by captains');
select t.as_user(19), t.fails($$select public.vote_result((select id from g1), 'home')$$, 'check-in', 'only players who checked in vote');
select t.as_user(1), t.fails($$select public.vote_result((select id from g1), 'home', t.uid(1))$$, 'otro jugador', 'no voting yourself MVP');
select t.as_user(1), t.eq(public.vote_result((select id from g1), 'home', t.uid(2)), 'counted', 'one vote counts, decides nothing');
select t.as_user(6), t.eq(public.vote_result((select id from g1), 'away', t.uid(7)), 'counted', 'a split vote decides nothing');
select t.as_user(2), t.eq(public.vote_result((select id from g1), 'home', t.uid(3)), 'counted', '2 of 6 isn''t half');
select t.as_user(3), t.eq(public.vote_result((select id from g1), 'home', t.uid(2)), 'decided', 'half of the players agree: decided');
select t.eq((select winner || '/' || status from public.games where id = (select id from g1)), 'home/confirmed', 'the majority result shows');
reset role; update public.games set starts_at = now() - interval '5 hours' where id = (select id from g1); select public.finalize_due(); set role authenticated;
select t.as_user(1), t.eq((select points from public.player_stats where user_id = t.uid(1)), 75, 'played +30, 3v3 win +25, organized with 6 +20');
select t.eq((select points from public.player_stats where user_id = t.uid(6)), 30, 'loser still +30 for playing');
select t.eq((select points || '/' || mvps from public.player_stats where user_id = t.uid(2)), '85/1', 'MVP with 2 votes in a competitive game: +30');
select t.eq((select games || '/' || wins || '/' || losses from public.player_stats where user_id = t.uid(6)), '1/0/1', 'stats count the result');
select t.as_user(7), t.fails($$select public.vote_result((select id from g1), 'away')$$, 'cerró', 'no votes after the payout');
select t.as_user(2), t.eq((select count(*)::int from public.points_ledger where user_id = t.uid(1)), 0, 'can''t read someone else''s ledger');

-- open pichangas: join any side, organizer balances teams, a 4th win in a day pays only for playing
reset role;
create or replace function t.quick(winner text, home int[], away int[]) returns uuid language plpgsql as $$
declare g uuid; n int;
begin
  perform t.as_user(home[1]);
  g := public.create_game('3v3', true, (select id from public.courts limit 1), now() + interval '5 min', 60, 0, 100);
  foreach n in array home[2:] loop perform t.as_user(n); perform public.join_game(g, 'home'); end loop;
  foreach n in array away loop perform t.as_user(n); perform public.join_game(g, 'away'); end loop;
  perform t.checkin(g, home || away);
  reset role; update public.games set starts_at = now() - interval '61 min' where id = g; set role authenticated;
  foreach n in array home || away loop perform t.as_user(n); perform public.vote_result(g, winner); end loop;
  reset role; update public.games set starts_at = now() - interval '5 hours' where id = g; perform public.finalize_due(); set role authenticated;
  return g;
end $$;
grant execute on function t.quick to authenticated;
set role authenticated;
select t.quick('draw', array[1,2,3], array[9,10,11]);
select t.eq((select points from public.player_stats where user_id = t.uid(1)), 140, 'draw: +30 playing, +15 draw, +20 organizing');
select t.quick('home', array[1,2,3], array[9,10,11]);
select t.quick('home', array[1,2,3], array[9,10,11]);
select t.eq((select points from public.player_stats where user_id = t.uid(1)), 350, 'wins 2 and 3 of the day pay, and the 3rd game this week adds the +60 streak');
select t.as_user(1), t.eq((select count(*)::int from public.points_ledger where user_id = t.uid(1) and kind = 'streak'), 1, 'the weekly streak pays once');
select t.quick('home', array[1,2,3], array[9,10,11]);
select t.eq((select points from public.player_stats where user_id = t.uid(1)), 400, '4th win in a day (and 3rd against the same group) pays only for playing and organizing');

select t.as_user(12);
create temp table g2 as select public.create_game('3v3', true, (select id from public.courts limit 1), now() + interval '5 min', 60, 0, 100) id;
grant select on g2 to authenticated;
select t.as_user(n), public.join_game((select id from g2), 'any') from unnest(array[13, 14, 16]) n;
select t.eq((select count(*)::int from public.game_players where game_id = (select id from g2) and side = 'away'), 2, 'joining ''any'' fills the smaller side');
select t.as_user(13), t.fails($$select public.make_teams((select id from g2))$$, 'lleva el partido', 'only the organizer balances teams');
reset role; select public.award(t.uid(16), 2000, 'admin'); set role authenticated;
select t.as_user(12), public.make_teams((select id from g2));
select t.eq((select side from public.game_players where game_id = (select id from g2) and user_id = t.uid(16)), 'home', 'strongest player goes first to A');
select t.eq((select count(*)::int from public.game_players where game_id = (select id from g2) and side = 'home'), 2, 'teams are even');
select t.checkin((select id from g2), array[12, 13, 14]);
reset role; update public.games set starts_at = now() - interval '61 min' where id = (select id from g2); set role authenticated;
select t.as_user(12), public.vote_result((select id from g2), 'home');
select t.as_user(13), public.vote_result((select id from g2), 'away');
reset role; update public.games set starts_at = now() - interval '5 hours' where id = (select id from g2); select public.finalize_due(); set role authenticated;
select t.eq((select status || '/' || coalesce(winner, '-') from public.games where id = (select id from g2)), 'played/-', 'no majority: played, no result');
select t.eq((select no_shows || '/' || fair_play from public.player_stats where user_id = t.uid(16)), '1/90', 'no-show costs 10 reliability');
select t.eq((select games || '/' || wins from public.player_stats where user_id = t.uid(13)), '1/0', 'no result: the game counts, no win');

-- ── the game carrier: the organizer hands the match to a player, who runs it ──
select t.as_user(12);
create temp table g3 as select public.create_game('3v3', true, (select id from public.courts limit 1), now() + interval '2 hours', 60, 0, 100, null, null, null, 30, 'Yape 111') id;
grant select on g3 to authenticated;
select t.as_user(n), public.join_game((select id from g3), 'any') from unnest(array[13, 14]) n;
select t.as_user(13), t.fails($$select public.set_game_carrier((select id from g3), t.uid(13))$$, 'quien lleva', 'a player can''t take the game for themselves');
select t.as_user(12), t.fails($$select public.set_game_carrier((select id from g3), t.uid(19))$$, 'está en el partido', 'only to a player in the game');
select t.as_user(12), public.set_game_carrier((select id from g3), t.uid(13));
select t.eq(public.game_boss((select id from g3)), t.uid(13), 'the carrier is in charge');
select t.as_user(13), public.set_pay_to((select id from g3), 'Plin 222');
select t.as_user(13), public.set_paid((select id from g3), t.uid(14), true);
select t.eq((select paid from public.game_players where game_id = (select id from g3) and user_id = t.uid(14)), true, 'the carrier marks who paid');
select t.as_user(12), t.fails($$select public.set_paid((select id from g3), t.uid(14), false)$$, 'lleva el partido', 'the organizer handed it over: no more payment ticks');
select t.as_user(12), t.eq((select pay_to from public.game_private where game_id = (select id from g3)), 'Plin 222', 'the organizer still sees where to pay');
select t.as_user(13), public.set_game_carrier((select id from g3), t.uid(14));
select t.eq(public.game_boss((select id from g3)), t.uid(14), 'the carrier can pass it on');
select t.as_user(13), t.fails($$select public.set_game_carrier((select id from g3), t.uid(13))$$, 'quien lleva', 'once passed on, it''s not yours');
select t.as_user(12), public.set_game_carrier((select id from g3), null);
select t.eq(public.game_boss((select id from g3)), t.uid(12), 'the organizer takes it back');
select t.as_user(12), public.set_game_carrier((select id from g3), t.uid(14));
select t.as_user(14), public.leave_game((select id from g3));
select t.eq(public.game_boss((select id from g3)), t.uid(12), 'when the carrier leaves, it goes back to the organizer');
select t.as_user(13), t.fails($$select public.cancel_game((select id from g3))$$, 'lleva el partido', 'only whoever is in charge cancels');
select t.as_user(13); update public.games set carrier = t.uid(13) where id = (select id from g3);
select t.eq(public.game_boss((select id from g3)), t.uid(12), 'nobody sets the carrier by writing to games');

-- ── training: 25 points an hour, needs a partner ──
set role authenticated;
select t.as_user(9);
create temp table tr as select public.create_game('training', false, (select id from public.courts limit 1), now() + interval '5 min', 120, 0, 100) id;
grant select on tr to authenticated;
select t.as_user(10), public.join_game((select id from tr), 'home');
select t.checkin((select id from tr), array[9, 10]);
reset role;
update public.games set starts_at = now() - interval '3 hours' where id = (select id from tr);
update public.game_players set checked_in_at = now() - interval '3 hours' where game_id = (select id from tr);
select public.finalize_due();
select t.eq((select sum(amount)::int from public.points_ledger where user_id = t.uid(9) and kind = 'training'), 50, 'training 2 hours = +50');

-- ── privacy and safety ──
set role authenticated;
select t.as_user(3), t.eq((select count(*)::int from public.profiles where id = t.uid(21)), 0, 'minor hidden from strangers');
select t.fails($$insert into public.follows (follower, followee) values (t.uid(3), t.uid(21))$$, 'row-level security', 'can''t follow a minor');
select t.as_user(21), public.create_crew('Youth FC', 'YFC', 'Riverside', true);
insert into public.posts (user_id, media_path, media_kind, caption) values (t.uid(21), t.uid(21)::text || '/clip.mp4', 'video', 'first touch');
select t.eq((select crew_only from public.posts where user_id = t.uid(21)), true, 'minor posts stay in the crew');
select t.as_user(3), t.eq((select count(*)::int from public.posts where user_id = t.uid(21)), 0, 'stranger can''t see a minor''s post');
select t.as_user(3);
insert into public.posts (user_id, media_path, media_kind, caption) values (t.uid(3), t.uid(3)::text || '/clip.mp4', 'video', 'Friday nights');
select t.fails($$insert into public.posts (user_id, media_path, media_kind) values (t.uid(4), t.uid(4)::text || '/x.mp4', 'video')$$, 'row-level security', 'can''t post as someone else');
select t.fails($$insert into public.posts (user_id, media_path, media_kind) values (t.uid(3), t.uid(4)::text || '/x.mp4', 'video')$$, 'Sube el archivo primero', 'can''t post someone else''s file');
select t.as_user(4), t.eq((select count(*)::int from public.posts where user_id = t.uid(3)), 1, 'public post visible');
select t.fails($$insert into public.blocks (blocker, blocked) values (t.uid(3), t.uid(4))$$, 'row-level security', 'can''t block on someone''s behalf');
select t.as_user(3);
insert into public.blocks (blocker, blocked) values (t.uid(3), t.uid(4));
select t.as_user(4), t.eq((select count(*)::int from public.posts where user_id = t.uid(3)), 0, 'blocked player can''t see posts');
select t.as_user(1), t.eq((select count(*)::int from public.messages), 0, 'chat starts empty');
insert into public.messages (crew_id, user_id, body) values ((select id from public.crews where tag = 'NS'), t.uid(1), 'Tonight 8?');
select t.as_user(6), t.eq((select count(*)::int from public.messages), 0, 'other crews can''t read crew chat');
select t.fails($$insert into public.messages (crew_id, user_id, body) values ((select id from public.crews where tag = 'NS'), t.uid(6), 'hi')$$, 'row-level security', 'can''t post in another crew''s chat');
select t.as_user(21), t.fails($$insert into public.messages (game_id, user_id, body) values ((select id from g1), t.uid(21), 'hi')$$, 'row-level security', 'minor not in adult game chat');

-- ── goals: 3 reviewers approve, crewmates can't review, one level goal a week ──
select t.as_user(1), public.submit_goal('juggle-25', t.uid(1)::text || '/juggle.mp4');
select t.fails($$select public.submit_goal('juggle-25', t.uid(1)::text || '/juggle2.mp4')$$, 'already sent', 'goal once');
select t.fails($$select public.submit_goal('free-kick', t.uid(1)::text || '/fk.mp4')$$, 'unlocks at LVL 31', 'goal tier locked');
select t.as_user(20), public.staff_set_verified(t.uid(n), true) from unnest(array[2, 9, 12, 16]) n;
select t.as_user(2), t.fails($$select public.review_goal((select id from public.goal_submissions where user_id = t.uid(1)), true)$$, 'can''t review', 'crewmate can''t review');
select t.as_user(9), public.review_goal((select id from public.goal_submissions where user_id = t.uid(1) limit 1), true);
select t.as_user(12), public.review_goal((select id from public.goal_submissions where user_id = t.uid(1) limit 1), true);
select t.as_user(16), t.eq(public.review_goal((select id from public.goal_submissions where user_id = t.uid(1) limit 1), true), 'approved', '3 approvals');
select t.eq((select points from public.player_stats where user_id = t.uid(1)), 450, 'goal +50');
select t.as_user(1), public.submit_goal('bicycle', t.uid(1)::text || '/bike.mp4');
select t.fails($$select public.submit_goal('olympic', t.uid(1)::text || '/oly.mp4')$$, 'One level goal a week', 'one level goal a week');
select t.as_user(n), public.review_goal((select id from public.goal_submissions where goal_id = 'bicycle'), true) from unnest(array[9, 12, 16]) n;
select t.eq((select level from public.player_stats where user_id = t.uid(1)), 4, 'level goal = +1 level');
select t.eq((select points from public.player_stats where user_id = t.uid(1)), 600, 'level goal lands exactly on the next level');
select t.as_user(5), public.submit_goal('juggle-25', t.uid(5)::text || '/j.mp4');
select t.as_user(n), public.review_goal((select id from public.goal_submissions where user_id = t.uid(5)), false) from unnest(array[9, 12]) n;
select t.as_user(5), t.eq((select status from public.goal_submissions where user_id = t.uid(5)), 'rejected', '2 rejections');

-- ── championship: 4 crews, bracket, winners move on ──
select t.as_user(1);
create temp table cup as select public.create_tournament('Riverside Cup', 'championship', '3v3', 4, (select id from public.courts limit 1), current_date) id;
grant select on cup to authenticated;
select t.as_user(n), public.enter_tournament((select id from cup)) from unnest(array[1, 6, 11, 15]) n;
select t.as_user(2), t.fails($$select public.start_tournament((select id from cup), now() + interval '5 min')$$, 'organiser', 'only organiser starts');
select t.as_user(1), public.start_tournament((select id from cup), now() + interval '5 min');
select t.eq((select count(*)::int from public.games where tournament_id = (select id from cup)), 3, '4-crew bracket has 3 games');
reset role;
create or replace function t.play_cup(g uuid, h int, a int, tb text) returns void language plpgsql as $$
declare hc uuid; ac uuid; hp int[]; ap int[]; n int;
begin
  select home_crew, away_crew into hc, ac from public.games where id = g;
  select array_agg(right(user_id::text, 12)::int order by role, joined_at) into hp from (select * from public.crew_members where crew_id = hc order by role, joined_at limit 3) x;
  select array_agg(right(user_id::text, 12)::int order by role, joined_at) into ap from (select * from public.crew_members where crew_id = ac order by role, joined_at limit 3) x;
  foreach n in array hp || ap loop perform t.as_user(n); perform public.join_crew_side(g); end loop;
  reset role; update public.games set starts_at = now() + interval '5 min' where id = g; set role authenticated;
  perform t.checkin(g, hp || ap);
  reset role; update public.games set starts_at = now() - interval '15 min' where id = g; set role authenticated;
  perform t.as_user(hp[1]); perform public.report_score(g, h, a, tb);
  perform t.as_user(ap[1]); perform public.report_score(g, h, a, tb);
end $$;
grant execute on function t.play_cup to authenticated;
set role authenticated;
select t.as_user(1), t.fails($$select public.report_score((select id from public.games where tournament_id = (select id from cup) and round = 1 and slot = 1), 1, 1)$$, 'after kick-off', 'cup game: no score before kick-off');
select t.play_cup(id, 2, 1, null) from public.games where tournament_id = (select id from cup) and round = 1 and slot = 1;
select t.play_cup(id, 1, 1, 'away') from public.games where tournament_id = (select id from cup) and round = 1 and slot = 2;
select t.eq((select (home_crew is not null and away_crew is not null) from public.games where tournament_id = (select id from cup) and round = 2), true, 'winners fill the final (incl. penalties)');
select t.play_cup(id, 3, 0, null) from public.games where tournament_id = (select id from cup) and round = 2;
select t.eq((select status from public.tournaments where id = (select id from cup)), 'finished', 'championship finished');
select t.eq((select winner_crew is not null from public.tournaments where id = (select id from cup)), true, 'champion recorded');

-- ── zones ──
select t.eq((select sum(share)::int between 99 and 101 from public.zone_control), true, 'zone control shares add up');

-- ── Platinum ──
reset role;
select public.award(t.uid(7), 18000, 'admin');
set role authenticated;
select t.as_user(7), t.eq((select count(*)::int from public.platinum_invites where user_id = t.uid(7)), 1, 'Legend 50 + 2,000 XP = Major invitation');
select t.eq((select count(*) > 0 from public.notifications where user_id = t.uid(7) and kind = 'level_up'), true, 'level-up notification');
select public.accept_platinum();
select t.eq(public.my_level(), 1000, 'Major unlocks every mode');
select t.as_user(8), t.fails($$select public.accept_platinum()$$, 'don''t have an invitation', 'no invite, no Platinum');


-- ── official event: 8 crews, groups → semis → final ──
reset role;
insert into auth.users (id, email) select t.uid(n), 'p' || n || '@test.local' from generate_series(31, 71) n;
set role authenticated;
select t.as_user(n), public.complete_onboarding('ev' || n, 'Event ' || n, 'MF', 'right', 'Riverside', date '1995-01-01') from generate_series(31, 70) n;
select t.as_user(71), public.complete_onboarding('ev71', 'Seventeen', 'MF', 'right', 'Riverside', (current_date - interval '17 years')::date);
select t.as_user(31 + 5 * k), public.create_crew('Event Crew ' || k, 'E' || k, 'Riverside', true) from generate_series(0, 7) k;
select t.as_user(n), public.request_crew((select id from public.crews where tag = 'E' || ((n - 31) / 5))) from generate_series(31, 70) n where (n - 31) % 5 <> 0;
select t.as_user(31 + 5 * ((n - 31) / 5)), public.answer_crew_request((select id from public.crews where tag = 'E' || ((n - 31) / 5)), t.uid(n), true)
  from generate_series(31, 70) n where (n - 31) % 5 <> 0;
select t.as_user(71), public.request_crew((select id from public.crews where tag = 'E7'));
select t.as_user(66), public.answer_crew_request((select id from public.crews where tag = 'E7'), t.uid(71), true);

select t.as_user(31), t.fails($$select public.staff_create_event('Launch Cup', 'launch-cup', '5v5', (select id from public.courts limit 1), now() + interval '1 day', null, '$500 + trophy', 'x', 'x')$$, 'Only Venze staff', 'only staff create official events');
select t.as_user(20);
create temp table ev as select public.staff_create_event('Launch Cup', 'launch-cup', '5v5', (select id from public.courts limit 1), now() + interval '3 days', null, '$500 + trophy', 'Four Saturdays. One trophy.', 'Pitch 2 and 3') id;
grant select on ev to authenticated;
select t.eq((select roster_min from public.tournaments where id = (select id from ev)), 5, '5v5 event: roster 5–10');

reset role;
create or replace function t.roster(k int) returns uuid[] language sql as $$ select array_agg(t.uid(n)) from generate_series(31 + 5 * k, 35 + 5 * k) n $$;
grant execute on function t.roster to authenticated;
set role authenticated;
select t.as_user(32), t.fails($$select public.register_crew((select id from ev), t.roster(0))$$, 'captain registers', 'only the captain registers');
select t.as_user(31), t.fails($$select public.register_crew((select id from ev), (t.roster(0))[1:4])$$, '5 to 10 players', 'roster needs 5+');
select t.fails($$select public.register_crew((select id from ev), (t.roster(0))[1:4] || t.uid(36))$$, 'in the crew', 'roster only from your crew');
select t.as_user(66), t.fails($$select public.register_crew((select id from ev), (t.roster(7))[1:4] || t.uid(71))$$, 'under 18', 'under-18 refused for an 18+ event');
select t.as_user(31 + 5 * k), public.register_crew((select id from ev), t.roster(k)) from generate_series(0, 7) k;
select t.eq((select count(*)::int from public.tournament_entries where tournament_id = (select id from ev)), 8, '8 crews registered');
select t.as_user(20), t.fails($$select public.start_event((select id from ev))$$, 'signed waivers', 'no start without waivers');
select t.as_user(n), public.accept_waiver((select id from ev)) from generate_series(31, 70) n;
select t.as_user(36), t.fails($$select public.start_event((select id from ev))$$, 'organiser', 'players can''t start the event');
reset role; update public.tournaments set kickoff_at = now() where id = (select id from ev); set role authenticated;
select t.as_user(20), public.start_event((select id from ev));
select t.eq((select count(*)::int from public.games where tournament_id = (select id from ev)), 15, '12 group games + 2 semis + final');
select t.eq((select count(*)::int from public.games where tournament_id = (select id from ev) and stage = 'group' and group_name = 'A'), 6, 'group A plays 6 games');
select t.eq((select count(*)::int from public.game_players gp join public.games g on g.id = gp.game_id where g.tournament_id = (select id from ev) and g.stage = 'group'), 120, 'rosters seated into group games');
select t.as_user(31), t.fails($$select public.join_crew_side((select id from public.games where tournament_id = (select id from ev) and stage = 'group' limit 1))$$, 'event game', 'no joining event games by hand');

-- QR check-in at the venue
select t.as_user(31), t.fails($$select public.event_code((select id from ev))$$, 'organiser', 'players can''t read the check-in code');
select t.fails($$select public.event_check_in('launch-cup', 'WRONG1')$$, 'isn''t right', 'wrong code refused');
reset role; create temp table code as select checkin_code c from public.tournament_private where tournament_id = (select id from ev); grant select on code to authenticated; set role authenticated;
select t.as_user(n), public.event_check_in('launch-cup', (select c from code)) from generate_series(31, 70) n;
select t.eq((select count(*)::int from public.game_players gp join public.games g on g.id = gp.game_id where g.tournament_id = (select id from ev) and gp.checked_in_at is null), 0, 'QR check-in covers all your games');

-- play the groups: home wins 2-0, except one draw
reset role; update public.games set starts_at = now() - interval '15 min' where tournament_id = (select id from ev); set role authenticated;
reset role;
create or replace function t.cap(g uuid, s text) returns int language sql as $$
  select right(user_id::text, 12)::int from public.game_players where game_id = g and side = s and captain $$;
create or replace function t.play(g uuid, h int, a int, tb text default null) returns void language plpgsql as $$
begin
  perform t.as_user(t.cap(g, 'home')); perform public.report_score(g, h, a, tb);
  perform t.as_user(t.cap(g, 'away')); perform public.report_score(g, h, a, tb);
end $$;
grant execute on function t.cap to authenticated; grant execute on function t.play to authenticated;
set role authenticated;
select t.play(id, 1, 1) from public.games where tournament_id = (select id from ev) and stage = 'group' and slot = 1;
select t.eq((select status from public.games where tournament_id = (select id from ev) and stage = 'group' and slot = 1), 'confirmed', 'group games can end level');
select t.play(id, 2, 0) from public.games where tournament_id = (select id from ev) and stage = 'group' and slot <> 1 order by slot;
select t.eq((select count(*)::int from public.games where tournament_id = (select id from ev) and stage = 'semi' and home_crew is not null and away_crew is not null), 2, 'semis filled when the groups finish');
select t.eq((select home_crew from public.games where tournament_id = (select id from ev) and stage = 'semi' and slot = 1),
            (select crew_id from public.event_standings((select id from ev)) where group_name = 'A' limit 1), 'A1 plays in semi 1');
select t.eq((select away_crew from public.games where tournament_id = (select id from ev) and stage = 'semi' and slot = 1),
            (select crew_id from public.event_standings((select id from ev)) where group_name = 'B' offset 1 limit 1), 'semi 1 is A1 v B2');
select t.eq((select count(*)::int from public.game_players gp join public.games g on g.id = gp.game_id where g.tournament_id = (select id from ev) and g.stage = 'semi' and gp.checked_in_at is not null), 20, 'semi players already checked in');
select t.play(id, 3, 1) from public.games where tournament_id = (select id from ev) and stage = 'semi' order by slot;
select t.as_user(t.cap((select id from public.games where tournament_id = (select id from ev) and stage = 'final'), 'home')),
  t.fails($$select public.report_score((select id from public.games where tournament_id = (select id from ev) and stage = 'final'), 2, 2)$$, 'penalties', 'the final needs a winner');
select t.play(id, 2, 2, 'away') from public.games where tournament_id = (select id from ev) and stage = 'final';
select t.eq((select status from public.tournaments where id = (select id from ev)), 'finished', 'event finished');
select t.eq((select winner_crew from public.tournaments where id = (select id from ev)),
            (select away_crew from public.games where tournament_id = (select id from ev) and stage = 'final'), 'won on penalties');
select t.as_user(31), t.fails($$select public.staff_mark_prize_paid((select id from ev))$$, 'Staff only', 'only staff mark the prize paid');
select t.as_user(20), public.staff_mark_prize_paid((select id from ev));
select t.fails($$select public.staff_mark_prize_paid((select id from ev))$$, 'once', 'prize paid only once');


-- ── player draft: solo entries, 8 captains, snake order on a clock ──
reset role;
insert into auth.users (id, email) select t.uid(n), 'p' || n || '@test.local' from generate_series(101, 126) n;
create or replace function t.clock(ev uuid) returns int language sql security definer as $$
  select right(r.user_id::text, 12)::int from public.tournament_roster r, public.tournaments x
  where x.id = ev and r.tournament_id = ev and r.captain and r.crew_id = public._draft_team(ev, x.pick_no) $$;
create or replace function t.next_free(ev uuid) returns uuid language sql security definer as $$
  select d.user_id from public.draft_pool d where d.tournament_id = ev
  and not exists(select 1 from public.draft_picks x where x.tournament_id = ev and x.user_id = d.user_id) order by d.user_id limit 1 $$;
grant execute on function t.clock to authenticated; grant execute on function t.next_free to authenticated;
set role authenticated;
select t.as_user(n), public.complete_onboarding('dr' || n, 'Drafter ' || n, 'FW', 'right', 'Riverside', date '1996-03-01') from generate_series(101, 125) n;
select t.as_user(126), public.complete_onboarding('dr126', 'Young', 'FW', 'right', 'Riverside', (current_date - interval '17 years')::date);
select t.as_user(20);
select t.fails($$select public.staff_create_draft_event('Draft Cup', 'draft-cup', '3v3', (select id from public.courts limit 1), now() + interval '3 days', now() + interval '2 days', '$500 + trophy', 'x', 'x', 18, 9)$$, 'rounds', 'draft rounds fit the team size');
create temp table dev as select public.staff_create_draft_event('Draft Cup', 'draft-cup', '3v3', (select id from public.courts limit 1), now() + interval '3 days', now() + interval '2 days', '$500 + trophy', 'Enter solo. Get drafted.', 'Pitch 1', 18, 2, 60) id;
grant select on dev to authenticated;
select t.eq((select entry || '/' || draft_rounds from public.tournaments where id = (select id from dev)), 'draft/2', 'draft event created');
select t.as_user(1), t.fails($$select public.register_crew((select id from dev), array[t.uid(1)])$$, 'drafted', 'no crew registration for a draft event');
select t.as_user(126), t.fails($$select public.enter_draft((select id from dev), 'FW', null, true)$$, '18 and older', 'under-18 can''t enter the draft');
select t.as_user(101), t.fails($$select public.enter_draft((select id from dev), 'FW', null, false)$$, 'waiver', 'entering needs the waiver');
select t.as_user(n), public.enter_draft((select id from dev), case when n % 4 = 0 then 'GK' else 'MF' end, 'Left foot, fast.', true) from generate_series(101, 125) n;
select t.eq((select count(*)::int from public.draft_pool where tournament_id = (select id from dev)), 25, '25 players in the pool');
select t.as_user(109), t.fails($$select public.staff_add_draft_team((select id from dev), t.uid(101), 'Team One', 'T1')$$, 'Staff only', 'only staff name captains');
select t.as_user(20), t.fails($$select public.start_draft((select id from dev))$$, 'captains', 'no draft without 8 captains');
select t.fails($$select public.staff_add_draft_team((select id from dev), t.uid(126), 'Team Kid', 'TK')$$, 'in the draft pool', 'captains come from the pool');
select public.staff_add_draft_team((select id from dev), t.uid(100 + k), 'Draft Team ' || k, 'D' || k) from generate_series(1, 8) k;
select t.fails($$select public.staff_add_draft_team((select id from dev), t.uid(109), 'Draft Team 9', 'D9')$$, 'All 8 teams', 'only 8 teams');
select t.as_user(101), t.fails($$select public.enter_draft((select id from dev), 'FW', null, true)$$, 'already on a team', 'a captain isn''t also in the pool');
select t.eq((select count(*)::int from public.crew_members where crew_id in (select id from public.crews where event_id = (select id from dev))), 0, 'drafted teams don''t touch anyone''s crew');
select t.as_user(109), t.fails($$select public.start_draft((select id from dev))$$, 'Staff only', 'only staff start the draft');
select t.as_user(20), public.start_draft((select id from dev));
select t.eq((select draft_state from public.tournaments where id = (select id from dev)), 'live', 'the draft is live');
select t.as_user(125), t.fails($$select public.leave_draft((select id from dev))$$, 'started', 'no leaving once it''s live');
select t.as_user(109), t.fails($$select public.draft_pick((select id from dev), t.uid(110))$$, 'not on the clock', 'players can''t pick');
select t.as_user(t.clock((select id from dev))), public.draft_pick((select id from dev), t.uid(109));
select t.as_user(t.clock((select id from dev))), t.fails($$select public.draft_pick((select id from dev), t.uid(109))$$, 'already taken', 'a player is picked once');
select t.as_user(t.clock((select id from dev))), public.draft_pick((select id from dev), t.next_free((select id from dev))) from generate_series(2, 15);
select t.eq((select count(distinct crew_id)::int from public.draft_picks where tournament_id = (select id from dev) and pick_no in (7, 8)), 1, 'snake order: the 8th pick also makes the 9th');
reset role;
select public.award(t.uid(125), 900, 'admin');
update public.tournaments set pick_deadline = now() - interval '1 second' where id = (select id from dev);
set role anon; select set_config('request.jwt.claim.sub', '', false);
select t.eq((select jsonb_array_length(public.draft_board('draft-cup')->'picks')), 16, 'clock ran out: the board auto-picks (signed out too)');
reset role; set role authenticated; select t.as_user(20);
select t.eq((select user_id from public.draft_picks where tournament_id = (select id from dev) and auto), t.uid(125), 'auto-pick takes the best available player');
select t.eq((select draft_state from public.tournaments where id = (select id from dev)), 'done', 'draft done after 2 rounds');
select t.eq((select count(*)::int from public.tournament_roster where tournament_id = (select id from dev) and waiver_accepted_at is not null), 24, 'every drafted player carries their waiver');
reset role; update public.tournaments set kickoff_at = now() where id = (select id from dev); set role authenticated;
select t.as_user(20), public.start_event((select id from dev));
select t.eq((select count(*)::int from public.games where tournament_id = (select id from dev)), 15, 'drafted teams play groups + knockouts');
select t.eq((select bool_and(right(gp.user_id::text, 12)::int between 101 and 108) from public.game_players gp join public.games g on g.id = gp.game_id
             where g.tournament_id = (select id from dev) and gp.captain), true, 'the drafted captains captain their games');


-- ── team invite links, staff embeds, goals proven by video ──
select t.as_user(1), t.eq(length(public.crew_invite()), 10, 'a team gets an invite code');
reset role; create temp table inv as select code from public.crew_invites where crew_id = (select id from public.crews where tag = 'NS'); grant select on inv to authenticated, anon; set role authenticated;
select t.as_user(2), t.eq(public.crew_invite(), (select code from inv), 'teammates share the same link');
select t.as_user(6), t.eq((select count(*)::int from public.crew_invites where crew_id = (select id from public.crews where tag = 'NS')), 0, 'other teams can''t read the code');
select t.as_user(19), t.fails($$select public.join_crew_by_code('nope123456')$$, 'no es válido', 'a bad link is refused');
select t.as_user(19), t.eq(public.join_crew_by_code((select code from inv)), (select id from public.crews where tag = 'NS'), 'the link joins instantly');
select t.eq((select count(*)::int from public.crew_members where crew_id = (select id from public.crews where tag = 'NS')), 6, 'one more player in the team');
select t.as_user(6), t.fails($$select public.join_crew_by_code((select code from inv))$$, 'Ya estás en un equipo', 'one team at a time');
select t.as_user(3), t.fails($$insert into public.posts (user_id, embed_kind, embed_id) values (t.uid(3), 'tiktok', '7234567890123456789')$$, 'equipo de Venze', 'only staff post TikTok/YouTube');
select t.as_user(20);
insert into public.posts (user_id, embed_kind, embed_id, embed_author, caption) values (t.uid(20), 'youtube', 'dQw4w9WgXcQ', 'Canal oficial', 'Golazo');
select t.as_user(3), t.eq((select count(*)::int from public.posts where embed_kind = 'youtube'), 1, 'everyone sees staff embeds');
select t.as_user(3), t.fails($$insert into public.posts (user_id, embed_kind, embed_id) values (t.uid(3), 'instagram', 'C8abcdEFgh')$$, 'equipo de Venze', 'only staff post Instagram/Facebook too');
insert into public.posts (user_id, media_path, media_kind, game_id, is_goal) values (t.uid(3), t.uid(3)::text || '/gol.mp4', 'video', (select id from g1), true);
select t.eq((select count(*)::int from public.posts where user_id = t.uid(3) and is_goal), 1, 'a goal with video from a game you played');
select t.as_user(4), t.fails($$insert into public.posts (user_id, media_path, media_kind, game_id, is_goal) values (t.uid(4), t.uid(4)::text || '/gol.mp4', 'video', (select id from g1), true)$$, 'check-in', 'no goal from a game you didn''t play');


-- ── favourite teams and their official videos ──
select t.as_user(3), public.set_fav_teams('alianza-lima', 'sel-peru');
select t.eq((select fav_club || '/' || fav_national from public.profiles where id = t.uid(3)), 'alianza-lima/sel-peru', 'a player picks a club and a national team');
select t.fails($$select public.set_fav_teams('sel-peru', null)$$, 'club de la lista', 'a national team isn''t a club');
select t.fails($$select public.set_fav_teams('no-such-team', null)$$, 'club de la lista', 'only teams on the list');
select t.fails($$select public.staff_save_team('alianza-lima', 'Alianza Lima', 'club', 'PE', 'Perú', null, null, array['UCaaaaaaaaaaaaaaaaaaaaaa'], true)$$, 'equipo de Venze', 'only staff link YouTube channels');
select t.as_user(20), public.staff_save_team('alianza-lima', 'Alianza Lima', 'club', 'PE', 'Perú', '#0B1F4B', '#FFFFFF', array['UCaaaaaaaaaaaaaaaaaaaaaa'], true);
select t.fails($$select public.staff_save_team('alianza-lima', 'Alianza Lima', 'club', 'PE', 'Perú', null, null, array['not-a-channel'], true)$$, 'canales', 'channel ids are checked');
select t.fails($$select public.claim_team_refresh('wrong', 'alianza-lima')$$, 'autorizado', 'refreshing needs the server key');
reset role; insert into public.app_private (key, value) values ('ingest_key', 'test-key') on conflict (key) do update set value = excluded.value; set role authenticated;
select t.as_user(3), t.eq((select count(*)::int from public.app_private), 0, 'nobody reads the server key');
select t.eq(public.claim_team_refresh('test-key', 'alianza-lima'), array['UCaaaaaaaaaaaaaaaaaaaaaa'], 'a stale team is claimed for a refresh');
select t.eq(public.claim_team_refresh('test-key', 'alianza-lima'), null::text[], 'a fresh team isn''t fetched again');
select t.eq(public.ingest_team_videos('test-key', 'alianza-lima', '[{"id":"dQw4w9WgXcQ","title":"Resumen","channel":"Alianza Lima","published":"2026-12-01T20:00:00Z"},{"id":"bad","title":"x","published":"2026-12-01T20:00:00Z"}]'::jsonb), 1, 'valid videos are stored, bad ids dropped');
select t.eq((select count(*)::int from public.team_videos where team_id = 'alianza-lima'), 1, 'players read team videos');
select t.fails($$insert into public.team_videos (team_id, video_id, title, published_at) values ('alianza-lima', 'aaaaaaaaaaa', 'x', now())$$, 'row-level security', 'players can''t add team videos');

-- ── the new-player flow: details, invites, the first-game promo, scouting, deleting your account ──
select t.as_user(5), public.set_player_details('amateur', 'Colegio San Pedro', array['Messi', 'Guerrero', 'Cueto', 'Extra'], array['Surco', 'Surco', 'Barranco'], null);
select t.eq((select category || '/' || cardinality(fav_players) || '/' || cardinality(play_areas) from public.profiles where id = t.uid(5)), 'amateur/3/2', 'details saved, at most 3 players, areas without repeats');
select t.as_user(5), t.fails($$select public.set_player_details('crack', null, null, null, null)$$, 'categoría', 'only real categories');
select t.as_user(5), t.fails($$update public.profiles set invited_by = t.uid(6) where id = t.uid(5)$$, 'changed', 'nobody sets who invited them by hand');
select t.as_user(n), public.set_player_details('beginner', null, null, null, 'player5') from generate_series(7, 16) n;
select t.as_user(7), public.set_player_details('beginner', null, null, null, 'player6');
select t.eq((select invited_by from public.profiles where id = t.uid(7)), t.uid(5), 'an invite counts once and is never moved');
select t.as_user(5), t.eq(public.my_invites(), 0, 'friends count only once their phone is verified');
reset role; update auth.users set phone_confirmed_at = now() where id in (select t.uid(n) from generate_series(5, 15) n); set role authenticated;
select t.as_user(5), t.eq(public.my_invites(), 9, 'verified friends count');
select t.as_user(5), t.fails($$select public.claim_first_game_reward()$$, '1v1', 'no reward before your 1v1');
select t.as_user(5);
create temp table duel as select public.create_game('1v1', true, (select id from public.courts limit 1), now() + interval '5 min', 60, 0, 100) id;
grant select on duel to authenticated;
select t.as_user(6), public.join_game((select id from duel), 'any');
select t.checkin((select id from duel), array[5, 6]);
reset role; update public.games set starts_at = now() - interval '61 min' where id = (select id from duel); set role authenticated;
select t.as_user(5), public.vote_result((select id from duel), 'home');
select t.as_user(6), public.vote_result((select id from duel), 'home');
reset role; update public.games set starts_at = now() - interval '5 hours' where id = (select id from duel); select public.finalize_due(); set role authenticated;
select t.as_user(5), t.eq(public.my_first_duel(), (select id from duel), 'the 1v1 you organized and played counts');
select t.as_user(5), t.fails($$select public.claim_first_game_reward()$$, 'Te faltan 1', 'ten verified friends needed');
reset role; update auth.users set phone_confirmed_at = now() where id = t.uid(16); set role authenticated;
select t.as_user(5), public.claim_first_game_reward();
select t.as_user(5), t.fails($$select public.claim_first_game_reward()$$, 'Ya pediste', 'one reward per player');
select t.as_user(6), t.eq((select count(*)::int from public.promo_rewards), 0, 'nobody sees other players'' rewards');
select t.as_user(6), t.fails($$select public.staff_mark_reward_paid(t.uid(5), 'yape')$$, 'equipo de Venze', 'only staff mark a reward paid');
select t.as_user(20), public.staff_mark_reward_paid(t.uid(5), 'Yape 10 dic');
select t.as_user(5), t.eq((select paid_at is not null from public.promo_rewards where user_id = t.uid(5)), true, 'staff paid it');
select t.as_user(5), t.fails($$insert into public.promo_rewards (user_id, invites) values (t.uid(5), 99)$$, '', 'nobody writes rewards directly');
select t.as_user(8), t.fails($$select public.request_scouting()$$, '50 partidos', 'scouting opens at 50 games');
reset role; update public.player_stats set games = 50 where user_id = t.uid(8); set role authenticated;
select t.as_user(8), public.request_scouting();
select t.as_user(8), t.fails($$select public.request_scouting()$$, 'Ya lo pediste', 'one scouting request');
select t.as_user(9), t.fails($$select public.staff_handle_scouting(t.uid(8))$$, 'equipo de Venze', 'only staff handle scouting');
select t.as_user(20), public.staff_handle_scouting(t.uid(8));
select t.as_user(18);
create temp table gone as select public.create_game('3v3', true, (select id from public.courts limit 1), now() + interval '3 hours', 60, 0, 100) id;
grant select on gone to authenticated;
select t.as_user(19), public.join_game((select id from gone), 'any');
select t.as_user(18), public.delete_my_account();
reset role;
select t.eq((select count(*)::int from public.profiles where id = t.uid(18)) + (select count(*)::int from auth.users where id = t.uid(18)), 0, 'deleting your account removes you');
select t.eq((select status || '/' || coalesce(created_by::text, 'nobody') from public.games where id = (select id from gone)), 'cancelled/nobody', 'your open games are cancelled, history keeps no name');
select t.eq((select count(*)::int from public.notifications where user_id = t.uid(19) and title = 'Se canceló un partido'), 1, 'the players are told');
set role authenticated;

-- ── reference features: game type, invite-only, clip views ──
select t.as_user(3);
create temp table fr as select public.create_game('5v5', false, (select id from public.courts limit 1), now() + interval '5 hours', 60, 0, 100, null, null, null, null, null, true) id;
grant select on fr to authenticated;
select t.eq((select ranked::text || '/' || private::text from public.games where id = (select id from fr)), 'false/true', 'a friendly, invite-only game is stored as chosen');
create temp table comp as select public.create_game('7v7', true, (select id from public.courts limit 1), now() + interval '6 hours', 60, 0, 100) id;
create temp table trn as select public.create_game('training', true, (select id from public.courts limit 1), now() + interval '7 hours', 60, 0, 100) id;
grant select on comp, trn to authenticated;
select t.eq((select ranked::text || '/' || private::text from public.games where id = (select id from comp)), 'true/false', 'competitive and listed by default');
select t.eq((select ranked::text from public.games where id = (select id from trn)), 'false', 'training is never ranked');
select t.as_user(7), public.join_game((select id from fr), 'any');
select t.eq((select count(*)::int from public.game_players where game_id = (select id from fr)), 2, 'anyone with the link can join an invite-only game');
select t.as_user(7), public.view_post((select id from public.posts where user_id = t.uid(3) and caption = 'Friday nights'));
select public.view_post((select id from public.posts where user_id = t.uid(3) and caption = 'Friday nights'));
select t.eq((select views from public.posts where user_id = t.uid(3) and caption = 'Friday nights'), 2, 'views are counted');
select t.as_user(3), t.fails($$update public.posts set views = 9999 where user_id = t.uid(3) and caption = 'Friday nights'$$, 'Las vistas las cuenta Venze', 'nobody sets their own views');
update public.posts set caption = 'Friday nights!' where user_id = t.uid(3) and caption = 'Friday nights';
select t.eq((select count(*)::int from public.posts where user_id = t.uid(3) and caption = 'Friday nights!'), 1, 'editing a caption still works');
reset role;

-- ── rulebook v2: wins by format, fair play, seasons, trophies ──
reset role;
create or replace function t.quickm(m text, winner text, home int[], away int[]) returns uuid language plpgsql as $$
declare g uuid; n int;
begin
  perform t.as_user(home[1]);
  g := public.create_game(m, true, (select id from public.courts limit 1), now() + interval '5 min', 60, 0, 100);
  foreach n in array home[2:] loop perform t.as_user(n); perform public.join_game(g, 'home'); end loop;
  foreach n in array away loop perform t.as_user(n); perform public.join_game(g, 'away'); end loop;
  perform t.checkin(g, home || away);
  reset role; update public.games set starts_at = now() - interval '61 min' where id = g; set role authenticated;
  foreach n in array home || away loop perform t.as_user(n); perform public.vote_result(g, winner); end loop;
  reset role; update public.games set starts_at = now() - interval '5 hours' where id = g; perform public.finalize_due(); set role authenticated;
  return g;
end $$;
grant execute on function t.quickm to authenticated;
select public.award(t.uid(n), 0, 'admin') from generate_series(1, 1) n;
create temp table before5 as select user_id, points from public.player_stats where user_id in (t.uid(15), t.uid(17));
set role authenticated;
create temp table q5 as select t.quickm('5v5', 'home', array[12,13,14,15], array[16,17,19,10]) id;
reset role;
select t.eq((select sum(amount)::int from public.points_ledger where user_id = t.uid(15) and game_id = (select id from q5) and kind in ('played','win')), 70, '5v5 win: +30 playing, +40 win');
select t.eq((select string_agg(kind || amount, ',') from public.points_ledger where user_id = t.uid(17) and game_id = (select id from q5)), 'played30', '5v5 loss: +30 playing, no win');
select t.eq((select count(*) > 0 from public.trophies where user_id = t.uid(15) and code = 'ach:first-game'), true, 'first game: an achievement for the cabinet');
select t.eq((select sp.points from public.season_points sp where sp.user_id = t.uid(1) and sp.season_id = public.current_season()),
  (select points from public.player_stats where user_id = t.uid(1)), 'season XP adds up');
-- fair play: under 60 only friendly games; under 40 a 7-day suspension; leaving late costs 5
update public.player_stats set fair_play = 55 where user_id = t.uid(11);
set role authenticated;
select t.as_user(12);
create temp table compg as select public.create_game('5v5', true, (select id from public.courts limit 1), now() + interval '3 hours', 60, 0, 100) id;
create temp table frg as select public.create_game('5v5', false, (select id from public.courts limit 1), now() + interval '3 hours', 60, 0, 100) id;
create temp table soon as select public.create_game('5v5', false, (select id from public.courts limit 1), now() + interval '1 hour', 60, 0, 100) id;
grant select on compg, frg, soon to authenticated;
select t.as_user(11), t.fails($$select public.join_game((select id from compg), 'any')$$, 'amistosos', 'under 60: no competitive games');
select t.as_user(11), public.join_game((select id from frg), 'any');
select t.eq((select count(*)::int from public.game_players where game_id = (select id from frg) and user_id = t.uid(11)), 1, 'under 60: friendly games are open');
select t.as_user(19), public.join_game((select id from soon), 'any');
select t.as_user(19), public.leave_game((select id from soon));
reset role;
select t.eq((select fair_play from public.player_stats where user_id = t.uid(19)), 95, 'leaving less than 2 hours before costs 5');
update public.player_stats set fair_play = 35 where user_id = t.uid(17);
select public.check_suspension(t.uid(17));
select t.eq((select (suspended_until > now())::text || '/' || fair_play from public.player_stats where user_id = t.uid(17)), 'true/60', 'under 40: suspended 7 days, back at 60');
set role authenticated;
select t.as_user(17), t.fails($$select public.join_game((select id from frg), 'any')$$, 'suspendido', 'a suspended player can''t join');
-- a season closes with medals and district cups
reset role;
insert into public.seasons (id, name, starts_on, ends_on) values (99, 'Test', current_date - 70, current_date - 10) on conflict do nothing;
insert into public.season_points (season_id, user_id, points) values (99, t.uid(1), 2000), (99, t.uid(2), 950), (99, t.uid(3), 100)
  on conflict do nothing;
select public.close_seasons();
select t.eq((select title from public.trophies where user_id = t.uid(1) and code = 'medal:99'), 'Élite · Test', 'top 10 with 300+: Élite medal');
select t.eq((select title from public.trophies where user_id = t.uid(2) and code = 'medal:99'), 'Élite · Test', 'second place also top 10');
select t.eq((select count(*)::int from public.trophies where user_id = t.uid(3) and code = 'medal:99'), 0, 'under 300 XP: no medal');
select t.eq((select count(*)::int from public.trophies where user_id = t.uid(1) and kind = 'cup' and season_id = 99), 1, 'top 3 of the district: a cup');
select t.eq((select closed_at is not null from public.seasons where id = 99), true, 'the season is closed once');
select t.eq((select count(*) > 0 from public.trophies where kind = 'cup' and tournament_id = (select id from cup)), true, 'tournament winners get a cup');
set role authenticated;
select t.as_user(5), t.fails($$insert into public.trophies (user_id, kind, code, title) values (t.uid(5), 'cup', 'x', 'Fake cup')$$, 'row-level security', 'nobody hands themselves a cup');
select t.as_user(5), t.fails($$insert into public.season_points (season_id, user_id, points) values (0, t.uid(5), 99999)$$, 'row-level security', 'nobody writes season XP');
select t.as_user(5), t.fails($$select public.close_seasons()$$, 'permission denied', 'players can''t close a season');
reset role;
-- ── five countries: players, courts, teams and games carry a country and a state ──
insert into auth.users (id, email) select t.uid(n), 'p' || n || '@test.local' from generate_series(201, 203) n;
insert into public.courts (name, lat, lng, district, kind, country, state) values ('Zilker Park Field', 30.2669, -97.7729, 'Austin', 'free', 'US', 'TX');
set role authenticated;
select t.eq((select bool_and(country = 'PE') from public.profiles), true, 'countries: everyone made before is in Peru');
select t.as_user(201), public.complete_onboarding('tex201', 'Tex', 'MF', 'right', 'Austin', date '1995-03-01', 'US', 'TX');
select t.eq((select country || '/' || state || '/' || area from public.profiles where id = t.uid(201)), 'US/TX/Austin', 'countries: a player in Austin, Texas');
select t.as_user(202), t.fails($$select public.complete_onboarding('mx202', 'Mx', 'MF', 'right', 'Monterrey', date '1995-03-01', 'MX', 'NL')$$, 'Elige tu país', 'countries: only our five countries');
select t.as_user(203), public.complete_onboarding('sv203', 'Guanaco', 'FW', 'left', 'San Salvador', date '1998-07-01', 'SV', 'SS');
select t.eq((select country || '/' || state || '/' || area from public.profiles where id = t.uid(203)), 'SV/SS/San Salvador', 'countries: a player in San Salvador, El Salvador');
select t.eq((select count(*)::int from public.teams where country = 'SV' and kind = 'club' and active), 12, 'countries: Salvadoran clubs to pick from');
select t.as_user(202), public.complete_onboarding('lima202', 'Lima', 'MF', 'right', 'Miraflores', date '1995-03-01');
select t.eq((select country from public.profiles where id = t.uid(202)), 'PE', 'countries: the live app (no country sent) still makes Peruvian players');
select t.as_user(201);
create temp table g_us as select public.create_game('5v5', true, (select id from public.courts where name = 'Zilker Park Field'), now() + interval '1 day', 60, 0, 100) id;
select t.eq((select country from public.games where id = (select id from g_us)), 'US', 'countries: a game takes its court''s country (prices in dollars)');
select t.as_user(201), public.create_crew('Austin Ballers', 'ATX', 'Austin', true);
select t.eq((select country || '/' || state from public.crews where tag = 'ATX'), 'US/TX', 'countries: a team takes its captain''s country and state');
select t.as_user(201), t.fails($$update public.profiles set country = 'XX' where id = t.uid(201)$$, 'profiles_country_check', 'countries: no made-up country');
reset role;
-- ── AI moderation: the database only takes what the server signed (once enforcement is on) ──
create or replace function t.sig(n int, payload text) returns text language sql as $$
  select encode(hmac(t.uid(n)::text || '|' || payload, 'test-key', 'sha256'), 'hex') $$;
grant execute on function t.sig(int, text) to authenticated;
create temp table mod_mate as select right(user_id::text, 12)::int n from public.crew_members
  where crew_id = (select id from public.crews where tag = 'NS') and user_id <> t.uid(1) order by joined_at limit 1;
grant select on mod_mate to authenticated;
insert into public.app_private (key, value) values ('mod_key', 'test-key') on conflict (key) do update set value = excluded.value;
set role authenticated;
select t.as_user(1);
insert into public.messages (crew_id, user_id, body) values ((select id from public.crews where tag = 'NS'), t.uid(1), 'sin firma, todavía sin bloqueo');
select t.eq((select count(*)::int from public.messages where body = 'sin firma, todavía sin bloqueo'), 1, 'moderation: enforcement off, unsigned writes still work');
select t.fails($$insert into public.posts (user_id, media_path, media_kind, hidden) values (t.uid(1), t.uid(1)::text || '/x.mp4', 'video', true)$$, 'row-level security', 'moderation: only a signed write can hold a post');
reset role;
update public.app_private set value = 'on' where key = 'mod_enforce';
insert into public.app_private (key, value) values ('mod_enforce', 'on') on conflict (key) do update set value = 'on';
set role authenticated;
select t.as_user(1), t.fails($$insert into public.messages (crew_id, user_id, body) values ((select id from public.crews where tag = 'NS'), t.uid(1), 'hola')$$, 'row-level security', 'moderation: an unsigned message is refused');
select t.as_user(1), t.fails($$insert into public.messages (crew_id, user_id, body, mod_sig) values ((select id from public.crews where tag = 'NS'), t.uid(1), 'otra cosa', t.sig(1, 'msg|hola'))$$, 'row-level security', 'moderation: a signature only covers the exact text');
select t.as_user((select n from mod_mate)), t.fails($$insert into public.messages (crew_id, user_id, body, mod_sig) values ((select id from public.crews where tag = 'NS'), t.uid((select n from mod_mate)), 'hola', t.sig(1, 'msg|hola'))$$, 'row-level security', 'moderation: a signature only covers its own player');
select t.as_user(1);
insert into public.messages (crew_id, user_id, body, mod_sig) values ((select id from public.crews where tag = 'NS'), t.uid(1), 'hola ñaño', t.sig(1, 'msg|hola ñaño'));
select t.eq((select count(*)::int from public.messages where body = 'hola ñaño'), 1, 'moderation: a signed message goes through (accents too)');
select t.as_user(3), t.fails($$insert into public.comments (post_id, user_id, body) values ((select id from public.posts where caption = 'Friday nights!'), t.uid(3), 'golazo')$$, 'row-level security', 'moderation: an unsigned comment is refused');
select t.as_user(3);
insert into public.comments (post_id, user_id, body, mod_sig) values ((select id from public.posts where caption = 'Friday nights!'), t.uid(3), 'golazo', t.sig(3, 'comment|golazo'));
select t.eq((select count(*)::int from public.comments where body = 'golazo' and user_id = t.uid(3)), 1, 'moderation: a signed comment goes through');
select t.as_user(3), t.fails($$insert into public.posts (user_id, media_path, media_kind, caption) values (t.uid(3), t.uid(3)::text || '/clip.mp4', 'video', 'sin firma')$$, 'row-level security', 'moderation: an unsigned post is refused');
select t.as_user(3);
insert into public.posts (user_id, media_path, media_kind, caption, hidden, mod_sig) values (t.uid(3), t.uid(3)::text || '/clip.mp4', 'video', 'en revisión', true, t.sig(3, 'post|en revisión|' || t.uid(3)::text || '/clip.mp4|true'));
select t.eq((select count(*)::int from public.posts where caption = 'en revisión'), 0, 'moderation: a held post is hidden, even from its owner');
select t.fails($$update public.posts set caption = 'cambiado sin revisar' where caption = 'Friday nights!'$$, 'row-level security', 'moderation: a caption can''t be changed without the check');
reset role;
create temp table held as select id from public.posts where caption = 'en revisión';
grant select on held to authenticated;
set role authenticated;
select t.as_user(3), t.fails($$select public.hold_post_for_review((select id from held), 'IA: sexual', 'firma-falsa')$$, 'No autorizado', 'moderation: nobody files an AI report by hand');
select t.as_user(3), public.hold_post_for_review((select id from held), 'IA: sexual', t.sig(3, 'hold|' || (select id from held)::text || '|IA: sexual'));
select t.as_user(3), t.fails($$select public.log_moderation('message', 'blocked', 'hate', 'x', '', 'firma-falsa')$$, 'No autorizado', 'moderation: players can''t write the log');
select t.as_user(3), public.log_moderation('message', 'blocked', 'hate', 'texto bloqueado', 'slur', t.sig(3, 'log|message|blocked|hate|texto bloqueado|slur'));
select t.as_user(3), t.eq((select count(*)::int from public.moderation_log), 0, 'moderation: players don''t see the log');
select t.as_user(20), t.eq((select count(*)::int from public.moderation_log where category = 'hate'), 1, 'moderation: staff see what was blocked');
select t.as_user(20), t.eq((select count(*)::int from public.reports where source = 'ai' and reporter is null and post_id = (select id from held)), 1, 'moderation: a held post waits in the staff queue');
select t.as_user(20), t.eq((select count(*)::int from public.posts where id = (select id from held)), 1, 'moderation: staff can see a held post');
select t.as_user(3), t.fails($$select public.staff_close_report((select id from public.reports where post_id = (select id from held)), true)$$, 'Staff only', 'moderation: only staff approve');
select t.as_user(20), public.staff_close_report((select id from public.reports where post_id = (select id from held)), true);
select t.as_user(7), t.eq((select count(*)::int from public.posts where id = (select id from held)), 1, 'moderation: approved by staff, the post is up');
reset role;
update public.app_private set value = 'off' where key = 'mod_enforce';
set role authenticated;
reset role;
-- ── team chat: unread messages ──
create temp table mate as select right(user_id::text, 12)::int n from public.crew_members
  where crew_id = (select id from public.crews where tag = 'NS') and user_id <> t.uid(1) order by joined_at limit 1;
grant select on mate to authenticated;
set role authenticated;
select t.as_user((select n from mate)), public.mark_team_chat_read();
select t.as_user((select n from mate)), t.eq(public.team_chat_unread(), 0, 'chat: nothing new after reading');
select t.as_user(1);
insert into public.messages (crew_id, user_id, body) values ((select id from public.crews where tag = 'NS'), t.uid(1), 'Mañana 8pm?');
insert into public.messages (crew_id, user_id, body) values ((select id from public.crews where tag = 'NS'), t.uid(1), 'Traigan pelota');
select t.as_user((select n from mate)), t.eq(public.team_chat_unread(), 2, 'chat: a teammate sees 2 new messages');
select t.as_user(1), t.eq(public.team_chat_unread(), 0, 'chat: your own messages are never unread');
select t.as_user((select n from mate)), public.mark_team_chat_read();
select t.as_user((select n from mate)), t.eq(public.team_chat_unread(), 0, 'chat: opening the chat clears it');
select t.as_user(6), t.eq(public.team_chat_unread(), 0, 'chat: another team''s messages don''t count');
select t.as_user((select n from mate));
update public.crew_members set chat_read_id = 0 where user_id = t.uid((select n from mate));
reset role;
select t.eq((select chat_read_id > 0 from public.crew_members where user_id = t.uid((select n from mate))), true, 'chat: nobody rewinds their read mark by hand');
set role authenticated;
reset role;

-- ── signed-out visitors see nothing ──
-- ── backend console: overview, suspensions, staff list, audit log ──
set role authenticated;
select t.as_user(5), t.fails($$select public.staff_overview()$$, 'Solo el equipo', 'console: players can''t open the overview');
select t.as_user(5), t.fails($$select public.staff_suspend(t.uid(7), 3, 'Insultos')$$, 'Solo el equipo', 'console: players can''t suspend anyone');
select t.as_user(5), t.fails($$select public.staff_add('x')$$, 'Solo el equipo', 'console: players can''t make staff');
select t.as_user(20);
select t.eq((public.staff_overview()->>'players')::int > 0, true, 'console: staff see the overview');
select t.eq(jsonb_array_length(public.staff_overview()->'signups'), 30, 'console: 30 days of sign-ups');
select t.eq(jsonb_array_length(public.staff_overview()->'by_country'), 5, 'console: one row per country');
select public.staff_suspend(t.uid(7), 3, 'Insultos en el chat');
select t.eq((select suspended_until > now() + interval '2 days' from public.player_stats where user_id = t.uid(7)), true, 'console: staff suspend a player for 3 days');
select t.fails($$select public.staff_suspend(t.uid(7), 0, 'Insultos')$$, 'entre 1 y 365', 'console: a suspension is 1 to 365 days');
select t.fails($$select public.staff_suspend(t.uid(7), 3, '')$$, 'motivo', 'console: a suspension needs a reason');
select t.fails($$select public.staff_suspend(t.uid(20), 3, 'Prueba')$$, 'suspenderte', 'console: staff can''t suspend themselves');
select public.staff_lift_suspension(t.uid(7));
select t.eq((select suspended_until is null from public.player_stats where user_id = t.uid(7)), true, 'console: and lift it early');
select t.eq((select count(*)::int from public.staff_audit where target = t.uid(7)), 2, 'console: both are in the audit log');
select t.fails($$select public.staff_remove(t.uid(20))$$, 'al menos una persona', 'console: the last staff member stays');
select public.staff_add('@' || (select handle from public.profiles where id = t.uid(8)));
select t.eq((select count(*)::int from public.staff_members()), 2, 'console: staff add a teammate by username');
select public.staff_remove(t.uid(8));
select t.eq((select count(*)::int from public.staff_members()), 1, 'console: and remove them');
select t.eq(public.staff_broadcast('Torneo este sábado', 'Inscríbete en la app', 'US', '/events'), (select count(*)::int from public.profiles where country = 'US'), 'console: an announcement reaches every player in one country');
reset role;
select t.eq((select count(*)::int from public.notifications where kind = 'admin' and title = 'Torneo este sábado' and user_id = t.uid(201)), 1, 'console: the player in Austin got it');
select t.eq((select count(*)::int from public.notifications where title = 'Torneo este sábado' and user_id = t.uid(1)), 0, 'console: players in Peru did not');
set role authenticated;
select t.as_user(20);
select t.fails($$select public.staff_broadcast('Otro aviso', null)$$, '10 minutos', 'console: one announcement every 10 minutes');
select t.fails($$select public.staff_broadcast('Hi', null)$$, '3 a 80', 'console: announcements need a real title');
select t.fails($$select public.staff_broadcast('Enlace externo', null, null, 'https://evil.example')$$, 'pantalla de la app', 'console: announcements only link inside the app');
create temp table cpost as select id from public.posts where not hidden and user_id <> t.uid(20) limit 1;
select public.staff_hide_post((select id from cpost), true);
select t.eq((select hidden from public.posts where id = (select id from cpost)), true, 'console: staff hide a post');
select public.staff_hide_post((select id from cpost), false);
select t.eq((select count(*)::int from public.staff_audit where action in ('hide_post', 'show_post') and detail = (select id::text from cpost)), 2, 'console: hiding and showing a post are logged');
select public.staff_note_export(12, 'PE');
select t.eq((select detail from public.staff_audit where action = 'export_players' order by id desc limit 1), '12 filas · PE', 'console: exports are logged');
select t.as_user(5), t.fails($$select public.staff_broadcast('Hola a todos', null)$$, 'Solo el equipo', 'console: players can''t send announcements');
select t.as_user(5);
select t.eq((select count(*)::int from public.staff_audit), 0, 'console: players can''t read the audit log');
select t.fails($$insert into public.staff_audit (action) values ('x')$$, 'row-level security', 'console: nobody writes the log by hand');
reset role;

-- ── push notifications: devices, what is sent, chat, reminders ──
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role authenticated;
select t.as_user(1), public.save_push_subscription('https://push.example/1', repeat('p', 40), repeat('a', 16), 'en');
select t.as_user(2), public.save_push_subscription('https://push.example/2', repeat('p', 40), repeat('a', 16), 'es');
select t.as_user(2), t.eq((select count(*)::int from public.push_subscriptions), 1, 'push: you see only your own devices');
select t.fails($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (t.uid(2), 'https://x.example/y', repeat('p', 40), repeat('a', 16))$$, 'row-level security', 'push: devices are saved through the app only');
select t.fails($$select public.save_push_subscription('http://insecure.example', repeat('p', 40), repeat('a', 16))$$, 'no se pudo', 'push: only https push services');
select t.as_user(3), public.save_push_subscription('https://push.example/2', repeat('p', 40), repeat('a', 16), 'pt');
select t.as_user(3), t.eq((select count(*)::int from public.push_subscriptions), 1, 'push: a phone moves to whoever signs in on it');
select t.as_user(2), public.save_push_subscription('https://push.example/2', repeat('p', 40), repeat('a', 16), 'es');
reset role;
select t.eq((select count(*)::int from net.calls), 0, 'push: nothing is sent before the push address is set');
insert into public.app_private (key, value) values ('push_url', 'https://app.test/api/push'), ('push_key', 'k-123')
  on conflict (key) do update set value = excluded.value;
select public.notify(t.uid(1), 'game', 'Ana joined your game', null, '/games/x');
select t.eq((select count(*)::int from net.calls), 1, 'push: a notification goes to the app');
select t.eq((select body->'subs'->0->>'endpoint' from net.calls order by id desc limit 1), 'https://push.example/1', 'push: only to that player''s devices');
select t.eq((select body->'subs'->0->>'lang' from net.calls order by id desc limit 1), 'en', 'push: in the language of that device');
select t.eq((select headers->>'x-push-key' from net.calls order by id desc limit 1), 'k-123', 'push: signed with the push key');
select public.notify(t.uid(7), 'game', 'x', null, 'https://evil.example');
select t.eq((select count(*)::int from net.calls), 1, 'push: players without a device are skipped');
select public.notify(t.uid(1), 'game', 'x', null, 'https://evil.example');
select t.eq((select body->>'link' from net.calls order by id desc limit 1), '/notifications', 'push: links stay inside the app');
-- a game in 30 minutes with players 1, 2 and 3, and its chat
insert into public.games (id, mode, court_id, starts_at, created_by)
  select 'aaaaaaaa-0000-4000-8000-000000000001', '5v5', id, now() + interval '30 minutes', t.uid(1) from public.courts where not demo order by created_at limit 1;
insert into public.game_players (game_id, user_id, side) values
  ('aaaaaaaa-0000-4000-8000-000000000001', t.uid(1), 'home'), ('aaaaaaaa-0000-4000-8000-000000000001', t.uid(2), 'home'), ('aaaaaaaa-0000-4000-8000-000000000001', t.uid(3), 'away');
insert into public.messages (game_id, user_id, body) values ('aaaaaaaa-0000-4000-8000-000000000001', t.uid(3), 'Llego en 10');
select t.eq((select jsonb_array_length(body->'subs') from net.calls order by id desc limit 1), 2, 'push: a chat message goes to the other players, not the sender');
select t.eq((select body->>'body' from net.calls order by id desc limit 1) like '%: Llego en 10', true, 'push: the message says who wrote it');
select t.eq((select body->>'tag' from net.calls order by id desc limit 1), 'game-aaaaaaaa-0000-4000-8000-000000000001', 'push: one notification per chat on the phone');
insert into public.blocks (blocker, blocked) values (t.uid(2), t.uid(3));
insert into public.messages (game_id, user_id, body) values ('aaaaaaaa-0000-4000-8000-000000000001', t.uid(3), 'Hola');
select t.eq((select body->'subs'->0->>'endpoint' from net.calls order by id desc limit 1) || (select jsonb_array_length(body->'subs') from net.calls order by id desc limit 1),
  'https://push.example/11', 'push: nobody gets chat pushes from someone they blocked');
delete from public.blocks where blocker = t.uid(2) and blocked = t.uid(3);
-- the reminder before kickoff, once
select t.eq(public.remind_due() >= 1, true, 'push: games starting within the hour get a reminder');
select t.eq((select count(*)::int from public.notifications where kind = 'reminder' and link = '/games/aaaaaaaa-0000-4000-8000-000000000001'), 3, 'push: every player gets the reminder');
select public.remind_due();
select t.eq((select count(*)::int from public.notifications where kind = 'reminder' and link = '/games/aaaaaaaa-0000-4000-8000-000000000001'), 3, 'push: the reminder goes out only once');
-- gone devices, only with the key
set role anon;
select t.fails($$select public.push_gone('wrong', array['https://push.example/1'])$$, 'No autorizado', 'push: removing devices needs the push key');
select t.eq(public.push_gone('k-123', array['https://push.example/1']), 1, 'push: the app removes devices the push service dropped');
reset role;
-- iPhones: saved through the app, only your own, and listed with every push for that player
select set_config('request.jwt.claim.sub', '', false);
set role authenticated;
select t.as_user(1), public.save_ios_device(repeat('ab', 32), 'sandbox', 'pt');
select t.as_user(2), t.eq((select count(*)::int from public.ios_devices), 0, 'iphone push: you see only your own phones');
select t.fails($$insert into public.ios_devices (user_id, token) values (t.uid(2), repeat('cd', 32))$$, 'row-level security', 'iphone push: phones are saved through the app only');
select t.fails($$select public.save_ios_device('not-a-token')$$, 'no se pudo', 'iphone push: only real device tokens');
select t.as_user(4), public.save_ios_device(upper(repeat('ab', 32)), 'production', 'es');
select t.as_user(4), t.eq((select env || ':' || lang from public.ios_devices), 'production:es', 'iphone push: a phone moves to whoever signs in on it');
select t.as_user(1), public.save_ios_device(repeat('ab', 32), 'sandbox', 'pt');
select t.as_user(1), t.eq((select count(*)::int from public.ios_devices), 1, 'iphone push: tokens are stored once, in lower case');
reset role;
select public.notify(t.uid(1), 'game', 'Ana joined your game', null, '/games/x');
select t.eq((select body->'ios'->0->>'token' from net.calls order by id desc limit 1), repeat('ab', 32), 'iphone push: a notification lists the player''s iPhones');
select t.eq((select body->'ios'->0->>'env' || ':' || (body->'ios'->0->>'lang') from net.calls order by id desc limit 1), 'sandbox:pt', 'iphone push: with its Apple server and language');
select t.eq((select jsonb_array_length(body->'subs') from net.calls order by id desc limit 1), 0, 'iphone push: browsers the player removed aren''t listed');
delete from public.push_subscriptions where user_id = t.uid(2);
insert into public.messages (game_id, user_id, body) values ('aaaaaaaa-0000-4000-8000-000000000001', t.uid(3), 'Ya llegué');
select t.eq((select body->'ios'->0->>'token' from net.calls order by id desc limit 1), repeat('ab', 32), 'iphone push: chat reaches players who only have the app');
set role anon;
select t.fails($$select public.ios_gone('wrong', array[repeat('ab', 32)])$$, 'No autorizado', 'iphone push: removing phones needs the push key');
select t.eq(public.ios_gone('k-123', array[repeat('ab', 32)]), 1, 'iphone push: the app removes phones Apple dropped');
reset role;
-- the Apple push key can be pasted in the console, in its file's format
set role authenticated;
select t.as_user(20), public.staff_set_app_key('APNS_KEY_P8', '-----BEGIN PRIVATE KEY-----' || repeat('A', 180) || '-----END PRIVATE KEY-----');
select t.as_user(20), t.fails($$select public.staff_set_app_key('APNS_KEY_ID', 'abc')$$, 'formato', 'iphone push: the Apple key id is 10 letters and digits');
reset role;
select t.eq((select value from public.app_private where key = 'key:APNS_KEY_P8'), repeat('A', 180), 'iphone push: the pasted .p8 keeps only the key itself');
delete from public.app_private where key = 'key:APNS_KEY_P8';
delete from public.app_private where key in ('push_url', 'push_key');
delete from public.games where id = 'aaaaaaaa-0000-4000-8000-000000000001';

-- ── API keys pasted in the console ──
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into public.app_private (key, value) values ('ingest_key', 'ingest-123') on conflict (key) do update set value = excluded.value;
set role authenticated;
select t.as_user(5), t.fails($$select public.staff_set_app_key('OPENAI_API_KEY', 'sk-proj-aaaaaaaaaaaaaaaaaaaaaaaa')$$, 'Solo el equipo', 'keys: players can''t save a key');
select t.as_user(20), public.staff_set_app_key('OPENAI_API_KEY', 'sk-proj-aaaaaaaaaaaaaaaaaaaaaaaa');
select t.as_user(20), t.fails($$select public.staff_set_app_key('INGEST_KEY', 'x-aaaaaaaaaaaaaaaaaaaaaaaaaa')$$, 'no existe', 'keys: only the four API keys');
select t.as_user(20), t.fails($$select public.staff_set_app_key('YOUTUBE_API_KEY', 'short')$$, 'formato', 'keys: a key that is too short is refused');
select t.as_user(20), t.eq(public.staff_app_keys(), array['OPENAI_API_KEY'], 'keys: staff see which keys are saved');
select t.as_user(20), t.eq((select count(*)::int from public.app_private), 0, 'keys: nobody reads the keys through the API');
select t.as_user(20), t.eq((select detail from public.staff_audit where action = 'set_key' order by id desc limit 1), 'OPENAI_API_KEY · guardada', 'keys: the log names the key, never its value');
select t.as_user(5), t.fails($$select public.staff_app_keys()$$, 'Solo el equipo', 'keys: players can''t list them');
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.fails($$select public.app_keys('wrong')$$, 'No autorizado', 'keys: the server key is needed to read them');
select t.eq(public.app_keys('ingest-123')->>'OPENAI_API_KEY', 'sk-proj-aaaaaaaaaaaaaaaaaaaaaaaa', 'keys: the app''s server reads them');
set role authenticated;
select t.as_user(20), public.staff_set_app_key('OPENAI_API_KEY', '');
select t.as_user(20), t.eq(public.staff_app_keys(), '{}'::text[], 'keys: staff can remove a key');
-- ── clubs' Instagram Reels ──
set role authenticated;
select t.as_user(20), public.staff_set_app_key('META_IG_USER_ID', '17841400000000000');
select t.as_user(20), t.fails($$select public.staff_set_app_key('META_IG_USER_ID', 'abc')$$, 'formato', 'instagram: the account id is digits');
select t.as_user(20), public.staff_set_app_key('META_IG_USERNAME', 'venzeapp');
select t.as_user(20), public.staff_set_app_key('META_ACCESS_TOKEN', 'EAAtesttesttesttesttesttest');
select t.as_user(20), t.eq(public.staff_app_keys(), array['META_ACCESS_TOKEN','META_IG_USERNAME','META_IG_USER_ID'], 'instagram: the connection is saved like a key');
select t.as_user(5), t.fails($$select public.staff_set_team_instagram((select id from public.teams limit 1), 'realmadrid')$$, 'Solo el equipo', 'instagram: players can''t set a club''s account');
select t.as_user(20), t.fails($$select public.staff_set_team_instagram((select id from public.teams limit 1), 'has space')$$, 'no es válido', 'instagram: a bad username is refused');
select t.as_user(20), public.staff_set_team_instagram((select id from public.teams order by id limit 1), 'RealMadrid');
select t.as_user(20), t.eq((select instagram from public.teams order by id limit 1), 'realmadrid', 'instagram: staff set a club''s account');
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.fails($$select public.claim_team_reels('wrong', (select id from public.teams order by id limit 1))$$, 'No autorizado', 'instagram: only the server claims a refresh');
select t.eq(public.claim_team_reels('ingest-123', (select id from public.teams order by id limit 1)), 'realmadrid', 'instagram: the server claims a club that is due');
select t.eq(public.claim_team_reels('ingest-123', (select id from public.teams order by id limit 1)), null::text, 'instagram: and not again for 3 hours');
select t.fails($$select public.ingest_team_reels('wrong', (select id from public.teams order by id limit 1), '[]')$$, 'No autorizado', 'instagram: only the server saves Reels');
select t.eq(public.ingest_team_reels('ingest-123', (select id from public.teams order by id limit 1),
  '[{"id":"DAbc123xyz_","caption":"Gol","author":"@realmadrid","published":"2026-12-28T20:00:00Z"},{"id":"bad id!","published":"2026-12-28T20:00:00Z"}]'), 1, 'instagram: Reels are saved, bad ids dropped');
select t.eq(public.ingest_team_videos('ingest-123', (select id from public.teams order by id limit 1), '[]'), 0, 'instagram: a YouTube save runs');
set role authenticated;
select t.as_user(1), t.eq((select count(*)::int from public.team_videos where source = 'instagram'), 1, 'instagram: YouTube''s clean-up leaves the Reels alone');
select t.as_user(1), t.eq((select short from public.team_videos where video_id = 'DAbc123xyz_'), true, 'instagram: players see the Reels, as vertical videos');
select t.as_user(20), public.staff_set_team_instagram((select id from public.teams order by id limit 1), '');
select t.as_user(20), t.eq((select count(*)::int from public.team_videos where source = 'instagram'), 0, 'instagram: removing the account removes its Reels');
select t.as_user(20), public.staff_set_app_key(k, '') from unnest(array['META_ACCESS_TOKEN','META_IG_USER_ID','META_IG_USERNAME']) k;
reset role;
update public.app_private set value = 'test-key' where key = 'ingest_key';

-- ── block avatars: only the player sets theirs, and it stays a small object ──
set role authenticated;
select t.as_user(1);
update public.profiles set avatar_cfg = '{"skin":"#F6D7C3","hair":"short","number":10}' where id = t.uid(1);
select t.eq((select avatar_cfg->>'hair' from public.profiles where id = t.uid(1)), 'short', 'avatar: a player saves their own');
update public.profiles set avatar_cfg = '{"hair":"afro"}' where id = t.uid(2);
reset role;
select t.eq((select avatar_cfg from public.profiles where id = t.uid(2)), null, 'avatar: nobody can set someone else''s');
select t.as_user(1), t.fails($$update public.profiles set avatar_cfg = to_jsonb(repeat('x', 700)) where id = t.uid(1)$$, 'avatar_cfg', 'avatar: not text, not huge');
reset role;

-- ── demo world: a demo account and its content are invisible to real players, and the other way round ──
reset role;
insert into auth.users (id, email) values (t.uid(301), 'demo301@test.local'), (t.uid(302), 'demo302@test.local');
set role authenticated;
select t.as_user(301), public.complete_onboarding('demo301', 'Demo 301', 'MF', 'right', 'Miraflores', date '1995-03-01');
select t.as_user(302), public.complete_onboarding('demo302', 'Demo 302', 'FW', 'left', 'Miraflores', date '1996-03-01');
reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.profiles set demo = true where id in (t.uid(301), t.uid(302));
insert into public.courts (name, lat, lng, added_by) values ('Demo Arena', -12.12, -77.03, t.uid(301));
select t.eq((select demo from public.courts where name = 'Demo Arena'), true, 'demo: a demo player''s court is a demo court');
insert into public.games (mode, court_id, starts_at, created_by)
  select '5v5', id, now() + interval '2 days', t.uid(301) from public.courts where name = 'Demo Arena';
select t.eq((select g.demo from public.games g join public.courts c on c.id = g.court_id where c.name = 'Demo Arena'), true, 'demo: a game at a demo court is a demo game');
select t.fails($$insert into public.games (mode, court_id, starts_at, created_by) select '5v5', id, now() + interval '2 days', t.uid(5) from public.courts where name = 'Demo Arena'$$,
  'no está disponible', 'demo: a real game can''t use a demo court');
set role authenticated;
select t.as_user(5);
select t.eq((select count(*)::int from public.profiles where id = t.uid(301)), 0, 'demo: real players don''t see demo players');
select t.eq((select count(*)::int from public.courts where name = 'Demo Arena'), 0, 'demo: real players don''t see demo courts');
select t.eq((select count(*)::int from public.games where demo), 0, 'demo: real players don''t see demo games');
select t.eq((select count(*)::int from public.player_stats where user_id = t.uid(301)), 0, 'demo: demo players aren''t in the real ranking');
select t.eq((select count(*)::int from public.nearby_courts(-12.12, -77.03, 5) where name = 'Demo Arena'), 0, 'demo: nearby courts leave demo courts out');
select t.fails($$insert into public.follows (follower, followee) values (t.uid(5), t.uid(301))$$, 'disponible', 'demo: a real player can''t follow a demo player');
select t.as_user(301);
select t.eq((select count(*)::int from public.profiles where not demo), 0, 'demo: the demo account sees no real players');
select t.eq((select count(*)::int from public.courts where not demo), 0, 'demo: the demo account sees no real courts');
select t.eq((select count(*)::int from public.profiles where id = t.uid(302)), 1, 'demo: demo players see each other');
select t.eq((select count(*)::int from public.nearby_courts(-12.12, -77.03, 5)), 1, 'demo: nearby courts show demo courts to the demo account');
select t.eq((select count(*)::int from public.nearby_courts(-12.12, -77.03, 0.01)), 1, 'nearby: a tiny radius still finds the court you are on');
select t.eq((select count(*)::int from public.nearby_courts(-12.30, -77.03, 5)), 0, 'nearby: courts outside the radius are left out');
select t.eq((select count(*)::int from public.nearby_courts(-12.12, -77.03, null)), 1, 'nearby: no radius means the default');
select t.fails($$insert into public.follows (follower, followee) values (t.uid(301), t.uid(5))$$, 'disponible', 'demo: the demo account can''t follow a real player');
select t.fails($$update public.profiles set demo = false where id = t.uid(301)$$, 'can''t be changed', 'demo: the flag can''t be switched off from the app');
select t.as_user(5);
select t.fails($$update public.profiles set demo = true where id = t.uid(5)$$, 'can''t be changed', 'demo: a real player can''t join the demo world');
select t.as_user(20);
select t.eq((public.staff_overview()->>'demo_players')::int, 2, 'demo: the console counts demo players apart');
select t.eq((select count(*)::int from public.profiles where demo), 0, 'demo: staff lists show real players only');
reset role;
select t.fails($$insert into public.staff (user_id) values (t.uid(301))$$, 'no puede ser del equipo', 'demo: a demo account can''t be staff');

-- ── demo world: the sample content builds, can be rebuilt, and stays out of the real world ──
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email) select public.demo_id(x), 'demo' || x || '@test.local' from generate_series(1, 16) x;
select t.eq(public.demo_seed() like 'demo: 18 players%', true, 'demo seed: builds the sample world');
select t.eq(public.demo_seed() like 'demo: 18 players, 6 courts, 9 games, 9 posts', true, 'demo seed: can be rebuilt');
select t.eq((select count(*)::int from public.games g join public.courts c on c.id = g.court_id where g.demo <> c.demo), 0, 'demo seed: every game is at a court of its own world');
select t.eq((select count(*)::int from public.profiles where demo and id::text like 'de000000-%'), 16, 'demo seed: 16 demo players');
set role authenticated;
select t.as_user(5);
select t.eq((select count(*)::int from public.games where created_by::text like 'de000000-%'), 0, 'demo seed: real players see none of it');
select t.eq((select count(*)::int from public.posts where demo), 0, 'demo seed: no demo posts in the real feed');
select t.as_user(301);
select t.eq((select count(*)::int from public.courts), 6, 'demo seed: the demo world sees its courts (a rebuild clears leftovers)');
set role authenticated;
select t.as_user(301);
select t.fails($$select public.demo_seed()$$, 'permission denied', 'demo seed: players can''t run it');
reset role;
reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.eq((select count(*)::int from public.profiles), 0, 'signed out: no profiles');
select t.eq((select count(*)::int from public.posts), 0, 'signed out: no posts');
select t.fails($$select public.create_game('3v3', true, null, now(), 60, 0, 100)$$, 'permission denied', 'signed out: no actions');
select t.eq((select jsonb_array_length(public.public_event('launch-cup')->'crews')), 8, 'signed out: the public event page works');
select t.eq((select public.public_event('launch-cup')::text like '%Event 3%'), false, 'public page shows crews, never player names');
select t.fails($$select public.event_code((select id from public.tournaments where slug = 'launch-cup'))$$, 'permission denied', 'signed out: no check-in code');
select t.fails($$select public.draft_pick((select id from public.tournaments where slug = 'draft-cup'), null)$$, 'permission denied', 'signed out: no picking');
select t.eq((public.crew_for_invite((select code from inv))->>'name'), 'Night Shift', 'signed out: an invite link shows the team');
select t.eq((select count(*)::int from public.game_private), 0, 'signed out: no Yape numbers');
select t.eq((select count(*)::int from public.team_videos), 0, 'signed out: no team videos');
select t.fails($$select public.staff_overview()$$, 'permission denied', 'signed out: no console');
select t.eq((select count(*) > 0 from public.teams), true, 'signed out: the team list is public (onboarding)');
reset role;
\echo 'ALL RULES TESTS PASSED'
