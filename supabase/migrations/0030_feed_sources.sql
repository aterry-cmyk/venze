-- 0030 · More feed sources: Instagram and Facebook videos (official embed players, posted by staff),
-- and YouTube Shorts from the clubs' channels (vertical, so they fill the feed screen).
alter table public.posts drop constraint if exists posts_embed_kind_check;
alter table public.posts add constraint posts_embed_kind_check check (embed_kind in ('tiktok','youtube','instagram','facebook'));

alter table public.team_videos add column if not exists short boolean not null default false;
create index if not exists team_videos_shorts on public.team_videos(team_id, short, published_at desc);

create or replace function public.ingest_team_videos(p_key text, p_team text, p_videos jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_key is distinct from (select value from app_private where key = 'ingest_key') then raise exception 'No autorizado.'; end if;
  insert into team_videos (team_id, video_id, title, channel_title, published_at, short)
  select p_team, v->>'id', left(v->>'title', 200), left(v->>'channel', 100), (v->>'published')::timestamptz, coalesce((v->>'short')::boolean, false)
  from jsonb_array_elements(p_videos) v
  where (v->>'id') ~ '^[A-Za-z0-9_-]{11}$'
  on conflict (team_id, video_id) do update set title = excluded.title, short = team_videos.short or excluded.short;
  get diagnostics n = row_count;
  -- keep the 30 newest videos and the 30 newest Shorts per team
  delete from team_videos t where t.team_id = p_team and t.video_id not in (
    (select video_id from team_videos where team_id = p_team and not short order by published_at desc limit 30)
    union all
    (select video_id from team_videos where team_id = p_team and short order by published_at desc limit 30));
  return n;
end $$;
revoke all on function public.ingest_team_videos(text, text, jsonb) from public;
grant execute on function public.ingest_team_videos(text, text, jsonb) to anon, authenticated;
