-- Hardening from Supabase's security scan: pin search_path on the remaining functions,
-- and make the notification triggers uncallable as API actions.
alter function public.distance_m(double precision, double precision, double precision, double precision) set search_path = public;
alter function public.mode_side_size(text) set search_path = public;
alter function public.platinum_points() set search_path = public;
alter function public.game_result(public.games) set search_path = public;
alter function public.guard_profile() set search_path = public;
alter function public.mode_min_checked_in(text) set search_path = public;
alter function public.points_for_level(int) set search_path = public;
alter function public.level_for_points(int) set search_path = public;
alter function public.tier_for(int, boolean) set search_path = public;
alter function public.mode_min_level(text) set search_path = public;
alter function public.guard_post() set search_path = public;
alter function public.guard_crew() set search_path = public;
revoke execute on function public.notify_like() from authenticated;
revoke execute on function public.notify_comment() from authenticated;
revoke execute on function public.notify_follow() from authenticated;
