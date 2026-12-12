-- 0019 · AI moderation. Chat messages, comments and posts are checked on the server before they're written
-- (Claude reads text, OpenAI looks at images). The server signs what it approved with a key only it and the
-- database know, and the database refuses an unsigned write once enforcement is switched on, so nobody can
-- skip the check by writing straight to the database. The AI never bans anyone: it blocks a message, or holds
-- a post for staff, and staff decide.
--
-- app_private keys (set by hand, never in a migration):
--   mod_key     the signing key (also MOD_SECRET on the server)
--   mod_enforce 'on' once the app that signs is live; until then unsigned writes still work as before

alter table public.messages add column if not exists mod_sig text;
alter table public.comments add column if not exists mod_sig text;
alter table public.posts add column if not exists mod_sig text;

-- the signature: hmac(user id | payload) with the key; payloads are built the same way in lib/moderation/sign.ts
create or replace function public.mod_signed(p_payload text, p_sig text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select p_sig is not null and auth.uid() is not null
    and exists(select 1 from app_private where key = 'mod_key')
    and p_sig = encode(hmac(auth.uid()::text || '|' || p_payload, (select value from app_private where key = 'mod_key'), 'sha256'), 'hex')
$$;
create or replace function public.mod_enforced() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value from app_private where key = 'mod_enforce'), 'off') = 'on'
$$;
-- what a write needs: a valid signature, or enforcement still off
create or replace function public.mod_ok(p_payload text, p_sig text) returns boolean
language sql stable security definer set search_path = public as $$
  select not mod_enforced() or mod_signed(p_payload, p_sig)
$$;
create or replace function public.post_payload(p_caption text, p_media text, p_hidden boolean) returns text
language sql immutable set search_path = public as $$
  select 'post|' || coalesce(p_caption, '') || '|' || coalesce(p_media, '') || '|' || p_hidden::text
$$;
revoke execute on function public.mod_signed(text, text) from public, anon;
revoke execute on function public.mod_enforced() from public, anon;
revoke execute on function public.mod_ok(text, text) from public, anon;
grant execute on function public.mod_signed(text, text) to authenticated;
grant execute on function public.mod_enforced() to authenticated;
grant execute on function public.mod_ok(text, text) to authenticated;

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (user_id = auth.uid() and public.can_chat(crew_id, game_id) and public.mod_ok('msg|' || body, mod_sig));

drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated with check (
  user_id = auth.uid() and exists(select 1 from public.posts p where p.id = post_id and public.can_see_post(p))
  and public.mod_ok('comment|' || body, mod_sig)
);

-- a post: approved as it is (caption, file, shown or held). Only the AI's signature can write a held post;
-- staff posts (the TikTok/YouTube tool) don't need one.
drop policy if exists posts_insert on public.posts;
create policy posts_insert on public.posts for insert to authenticated with check (
  user_id = auth.uid() and (public.is_staff() or (
    public.mod_ok(public.post_payload(caption, media_path, hidden), mod_sig)
    and (not hidden or public.mod_signed(public.post_payload(caption, media_path, hidden), mod_sig))))
);
drop policy if exists posts_update on public.posts;
create policy posts_update on public.posts for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and not hidden and (public.is_staff() or public.mod_ok(public.post_payload(caption, media_path, hidden), mod_sig)));
-- staff see held and hidden posts, to review them
drop policy if exists posts_staff_read on public.posts;
create policy posts_staff_read on public.posts for select to authenticated using (public.is_staff());

-- what the AI stopped, for staff
create table if not exists public.moderation_log (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('message','comment','post','profile','team')),
  action text not null check (action in ('blocked','held')),
  category text not null,
  excerpt text not null default '' check (length(excerpt) <= 300),
  note text check (length(note) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists moderation_log_recent on public.moderation_log (created_at desc);
create index if not exists moderation_log_user on public.moderation_log (user_id, created_at desc);
alter table public.moderation_log enable row level security;
drop policy if exists moderation_log_staff on public.moderation_log;
create policy moderation_log_staff on public.moderation_log for select to authenticated using (public.is_staff());

create or replace function public.log_moderation(p_kind text, p_action text, p_category text, p_excerpt text, p_note text, p_sig text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not mod_signed('log|' || p_kind || '|' || p_action || '|' || p_category || '|' || p_excerpt || '|' || coalesce(p_note, ''), p_sig) then
    raise exception 'No autorizado.';
  end if;
  insert into moderation_log (user_id, kind, action, category, excerpt, note) values (auth.uid(), p_kind, p_action, p_category, left(p_excerpt, 300), left(p_note, 300));
end $$;
revoke execute on function public.log_moderation(text, text, text, text, text, text) from public, anon;
grant execute on function public.log_moderation(text, text, text, text, text, text) to authenticated;

-- a post the AI held goes to the staff queue as a report with no player behind it
alter table public.reports alter column reporter drop not null;
alter table public.reports add column if not exists source text not null default 'player';
alter table public.reports drop constraint if exists reports_source_check;
alter table public.reports add constraint reports_source_check check (source in ('player','ai'));
create or replace function public.hold_post_for_review(p_post uuid, p_reason text, p_sig text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not mod_signed('hold|' || p_post || '|' || p_reason, p_sig) then raise exception 'No autorizado.'; end if;
  if not exists(select 1 from posts where id = p_post and user_id = auth.uid() and hidden) then raise exception 'No autorizado.'; end if;
  insert into reports (reporter, post_id, user_id, reason, source) values (null, p_post, auth.uid(), left(p_reason, 300), 'ai');
end $$;
revoke execute on function public.hold_post_for_review(uuid, text, text) from public, anon;
grant execute on function public.hold_post_for_review(uuid, text, text) to authenticated;

-- staff close a report: approve the post (it goes up) or keep it hidden
create or replace function public.staff_close_report(p_report uuid, p_show boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r reports;
begin
  if not is_staff() then raise exception 'Staff only.'; end if;
  select * into r from reports where id = p_report;
  if not found then raise exception 'Reporte no encontrado.'; end if;
  update reports set handled_at = now() where id = p_report;
  if r.post_id is not null then
    update posts set hidden = not p_show where id = r.post_id;
    if p_show and r.source = 'ai' then
      perform notify(r.user_id, 'post', 'Tu video ya está publicado', 'El equipo de Venze lo revisó.', '/p/' || r.post_id);
    end if;
  end if;
end $$;
revoke execute on function public.staff_close_report(uuid, boolean) from public, anon;
grant execute on function public.staff_close_report(uuid, boolean) to authenticated;
