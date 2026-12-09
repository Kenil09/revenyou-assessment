-- Extensions and the private `internal` schema for helpers PostgREST must not expose.
-- All writes go through SECURITY DEFINER functions; API roles get read access via RLS only.

create extension if not exists pgcrypto with schema extensions;

-- Helpers that must not be callable through the REST API live in `internal`,
-- a schema PostgREST does not expose.
create schema if not exists internal;
revoke all on schema internal from public;
grant usage on schema internal to authenticated, service_role;

-- New functions are not executable by API roles unless a migration grants it, and
-- new tables get no write grants for API roles. Each later migration grants exactly
-- what it needs next to the object it creates.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema internal revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon;
