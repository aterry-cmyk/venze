-- 0029 · Block avatars: a player's avatar as a small set of choices (skin, hair, kit, number, boots), drawn by the app.
-- Only the player writes it (the existing profiles_update policy); the database keeps it small and an object.
alter table public.profiles add column if not exists avatar_cfg jsonb;
do $$ begin
  alter table public.profiles add constraint profiles_avatar_cfg_check
    check (avatar_cfg is null or (jsonb_typeof(avatar_cfg) = 'object' and octet_length(avatar_cfg::text) <= 600));
exception when duplicate_object then null; end $$;
