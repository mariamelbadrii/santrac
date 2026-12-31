-- Same gap as migration 0005: PostgREST/Supabase API roles need explicit
-- table-level privileges before RLS ever gets a chance to evaluate, or
-- every request to the new tables fails with "permission denied for
-- table ..." regardless of policy. No grants to anon — employees and
-- activity_log are never touched by unauthenticated requests.
--
-- Reversible:
--   revoke all on table employees from authenticated;
--   revoke all on table activity_log from authenticated;
grant select, insert, update, delete on table public.employees
  to authenticated;

grant select on table public.activity_log
  to authenticated;
