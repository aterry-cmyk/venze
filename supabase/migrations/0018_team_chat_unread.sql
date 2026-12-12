-- 0018 · Team chat: how far each player has read, so the Equipo screen can show what's new.
alter table public.crew_members add column if not exists chat_read_id bigint not null default 0;
-- existing players start with everything already read, not with every old message lit up
update public.crew_members cm set chat_read_id = coalesce((select max(id) from public.messages m where m.crew_id = cm.crew_id), 0) where chat_read_id = 0;

-- messages in my team's chat I haven't seen: written by someone else, after I joined (capped at 99)
create or replace function public.team_chat_unread() returns int
language sql stable security definer set search_path = public as $$
  select least(count(*), 99)::int from crew_members cm
  join messages m on m.crew_id = cm.crew_id and m.id > cm.chat_read_id and m.created_at >= cm.joined_at
  where cm.user_id = auth.uid() and m.user_id <> auth.uid() and not blocked_between(m.user_id, auth.uid())
$$;

-- I opened the team chat: everything up to now is read
create or replace function public.mark_team_chat_read() returns void
language sql security definer set search_path = public as $$
  update crew_members cm set chat_read_id = coalesce((select max(id) from messages m where m.crew_id = cm.crew_id), 0)
  where cm.user_id = auth.uid()
$$;

revoke execute on function public.team_chat_unread() from public, anon;
revoke execute on function public.mark_team_chat_read() from public, anon;
grant execute on function public.team_chat_unread() to authenticated;
grant execute on function public.mark_team_chat_read() to authenticated;
