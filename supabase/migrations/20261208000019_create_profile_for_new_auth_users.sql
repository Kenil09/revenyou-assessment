-- Gives every new auth user a profile, so accounts created in the Supabase dashboard can
-- sign in. Workspace membership is still added explicitly (role and workspace are a
-- deliberate decision, never guessed).

create function internal.create_profile_for_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id, display_name, email_address)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(btrim(new.email), ''),
      'Unnamed user'
    ),
    coalesce(new.email, '')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger create_profile_after_auth_user_insert
  after insert on auth.users
  for each row execute function internal.create_profile_for_new_auth_user();

revoke execute on function internal.create_profile_for_new_auth_user() from public, anon, authenticated;
