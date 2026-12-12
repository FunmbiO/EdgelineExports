-- Supabase security advisor: pin the trigger function's search_path. It only
-- calls now(), which lives in pg_catalog and is always resolvable.
alter function public.set_updated_at() set search_path = '';
