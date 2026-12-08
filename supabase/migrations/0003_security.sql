-- Row-level security on every table. Reads are scoped; writes go through the rules functions.

alter table public.profiles enable row level security;
alter table public.profiles_private enable row level security;
alter table public.player_stats enable row level security;
alter table public.staff enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.crew_requests enable row level security;
alter table public.zones enable row level security;
alter table public.courts enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;
alter table public.score_reports enable row level security;
alter table public.disputes enable row level security;
alter table public.points_ledger enable row level security;
alter table public.participation_bank enable row level security;
alter table public.goals enable row level security;
alter table public.goal_submissions enable row level security;
alter table public.goal_reviews enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.platinum_invites enable row level security;

-- profiles: signed-in players see each other; under-16 players are only visible to their crew and to staff
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (
  not is_minor or id = auth.uid() or public.is_staff()
  or exists(select 1 from public.crew_members a join public.crew_members b on a.crew_id = b.crew_id where a.user_id = auth.uid() and b.user_id = profiles.id)
);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists private_read on public.profiles_private;
create policy private_read on public.profiles_private for select to authenticated using (id = auth.uid());

drop policy if exists stats_read on public.player_stats;
create policy stats_read on public.player_stats for select to authenticated using (true);

drop policy if exists follows_read on public.follows;
create policy follows_read on public.follows for select to authenticated using (true);
drop policy if exists follows_write on public.follows;
create policy follows_write on public.follows for insert to authenticated with check (
  follower = auth.uid() and not public.blocked_between(follower, followee)
  and not (select is_minor from public.profiles where id = followee)
);
drop policy if exists follows_delete on public.follows;
create policy follows_delete on public.follows for delete to authenticated using (follower = auth.uid());

drop policy if exists blocks_read on public.blocks;
create policy blocks_read on public.blocks for select to authenticated using (blocker = auth.uid());
drop policy if exists blocks_write on public.blocks;
create policy blocks_write on public.blocks for insert to authenticated with check (blocker = auth.uid() and blocked <> auth.uid());
drop policy if exists blocks_delete on public.blocks;
create policy blocks_delete on public.blocks for delete to authenticated using (blocker = auth.uid());

-- crews: public; youth crews' member list only to members
drop policy if exists crews_read on public.crews;
create policy crews_read on public.crews for select to authenticated using (true);
drop policy if exists crews_update on public.crews;
create policy crews_update on public.crews for update to authenticated using (public.is_crew_captain(id)) with check (public.is_crew_captain(id));
drop policy if exists members_read on public.crew_members;
create policy members_read on public.crew_members for select to authenticated using (
  not (select youth from public.crews where id = crew_id) or crew_id = public.my_crew() or public.is_staff()
);
drop policy if exists requests_read on public.crew_requests;
create policy requests_read on public.crew_requests for select to authenticated using (user_id = auth.uid() or public.is_crew_captain(crew_id));
drop policy if exists requests_delete on public.crew_requests;
create policy requests_delete on public.crew_requests for delete to authenticated using (user_id = auth.uid());

-- prevent a crew name/tag change from touching the protected columns
create or replace function public.guard_crew() returns trigger language plpgsql as $$
begin
  if new.id <> old.id or new.created_by <> old.created_by or new.youth <> old.youth or new.created_at <> old.created_at then
    raise exception 'That can''t be changed.'; end if;
  if new.tag !~ '^[A-Z0-9]{2,3}$' then raise exception 'A crew tag is 2–3 letters or numbers.'; end if;
  return new;
end $$;
drop trigger if exists guard_crew on public.crews;
create trigger guard_crew before update on public.crews for each row execute function public.guard_crew();

drop policy if exists zones_read on public.zones;
create policy zones_read on public.zones for select to authenticated using (true);
drop policy if exists courts_read on public.courts;
create policy courts_read on public.courts for select to authenticated using (true);

drop policy if exists tournaments_read on public.tournaments;
create policy tournaments_read on public.tournaments for select to authenticated using (true);
drop policy if exists entries_read on public.tournament_entries;
create policy entries_read on public.tournament_entries for select to authenticated using (true);

drop policy if exists games_read on public.games;
create policy games_read on public.games for select to authenticated using (true);
drop policy if exists gp_read on public.game_players;
create policy gp_read on public.game_players for select to authenticated using (true);
drop policy if exists reports_score_read on public.score_reports;
create policy reports_score_read on public.score_reports for select to authenticated using (true);
drop policy if exists disputes_read on public.disputes;
create policy disputes_read on public.disputes for select to authenticated using (
  public.is_staff() or exists(select 1 from public.game_players where game_id = disputes.game_id and user_id = auth.uid())
);

drop policy if exists ledger_read on public.points_ledger;
create policy ledger_read on public.points_ledger for select to authenticated using (user_id = auth.uid());
drop policy if exists bank_read on public.participation_bank;
create policy bank_read on public.participation_bank for select to authenticated using (user_id = auth.uid());

drop policy if exists goals_read on public.goals;
create policy goals_read on public.goals for select to authenticated using (true);
drop policy if exists subs_read on public.goal_submissions;
create policy subs_read on public.goal_submissions for select to authenticated using (
  user_id = auth.uid() or public.is_staff() or (status = 'pending' and public.can_review(id))
);
drop policy if exists greviews_read on public.goal_reviews;
create policy greviews_read on public.goal_reviews for select to authenticated using (
  reviewer = auth.uid() or exists(select 1 from public.goal_submissions s where s.id = submission_id and s.user_id = auth.uid())
);

-- feed
drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select to authenticated using (public.can_see_post(posts));
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated with check (user_id = auth.uid() and not hidden);
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and not hidden);
drop policy if exists posts_delete on public.posts;
create policy posts_delete on public.posts for delete to authenticated using (user_id = auth.uid() or public.is_staff());

drop policy if exists likes_read on public.likes;
create policy likes_read on public.likes for select to authenticated using (true);
drop policy if exists likes_insert on public.likes;
create policy likes_insert on public.likes for insert to authenticated with check (
  user_id = auth.uid() and exists(select 1 from public.posts p where p.id = post_id and public.can_see_post(p))
);
drop policy if exists likes_delete on public.likes;
create policy likes_delete on public.likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments for select to authenticated using (
  exists(select 1 from public.posts p where p.id = post_id and public.can_see_post(p)) and not public.blocked_between(user_id, auth.uid())
);
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated with check (
  user_id = auth.uid() and exists(select 1 from public.posts p where p.id = post_id and public.can_see_post(p))
);
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated using (
  user_id = auth.uid() or public.is_staff() or exists(select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())
);

-- chat: crew chat for members; game chat for the game's players (16+ only: adults and minors don't share a chat)
create or replace function public.can_chat(c uuid, g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when c is not null then c = public.my_crew()
    when g is not null then exists(select 1 from public.game_players where game_id = g and user_id = auth.uid())
                         and not (select is_minor from public.profiles where id = auth.uid())
    else false end
$$;
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated using (public.can_chat(crew_id, game_id) and not public.blocked_between(user_id, auth.uid()));
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated with check (user_id = auth.uid() and public.can_chat(crew_id, game_id));
drop policy if exists messages_delete on public.messages;
create policy messages_delete on public.messages for delete to authenticated using (user_id = auth.uid() or public.is_staff());

drop policy if exists notif_read on public.notifications;
create policy notif_read on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (reporter = auth.uid() and handled_at is null);
drop policy if exists reports_read on public.reports;
create policy reports_read on public.reports for select to authenticated using (reporter = auth.uid() or public.is_staff());

drop policy if exists invites_read on public.platinum_invites;
create policy invites_read on public.platinum_invites for select to authenticated using (user_id = auth.uid() or public.is_staff());

-- staff tools
create or replace function public.staff_hide_post(p uuid, h boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  update posts set hidden = h where id = p;
  update reports set handled_at = now() where post_id = p and handled_at is null;
end $$;

-- functions: nothing for signed-out visitors; signed-in players call the rules functions
revoke all on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.award(uuid, int, text, uuid, uuid, text) from authenticated;
revoke execute on function public.settle_game(uuid) from authenticated;
revoke execute on function public.confirm_game(uuid, int, int, text) from authenticated;
revoke execute on function public.notify(uuid, text, text, text, text) from authenticated;
revoke execute on function public.finalize_due() from authenticated;

-- ───────────────────────── storage: clips, goal videos, avatars ─────────────────────────
-- files live under <user id>/...; only the owner writes, signed-in players read

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 104857600, array['video/mp4','video/quicktime','video/webm','image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_read on storage.objects;
create policy media_read on storage.objects for select to authenticated using (bucket_id = 'media');
drop policy if exists media_insert on storage.objects;
create policy media_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists media_delete on storage.objects;
create policy media_delete on storage.objects for delete to authenticated using (
  bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
);
