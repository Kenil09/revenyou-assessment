-- Demo data: two workspaces, each with one member and one reviewer.
-- Every demo account uses the password `demo-password` (local development only).
-- No invoices are seeded: the evaluator submits them through the app.

insert into public.workspaces (id, workspace_name) values
  ('10000000-0000-4000-8000-000000000001', 'North Workshop'),
  ('10000000-0000-4000-8000-000000000002', 'South Workshop');

with demo_accounts (user_id, email_address, display_name) as (
  values
    ('20000000-0000-4000-8000-000000000001'::uuid, 'north.member@demo.test', 'Nora North (Member)'),
    ('20000000-0000-4000-8000-000000000002'::uuid, 'north.reviewer@demo.test', 'Rami North (Reviewer)'),
    ('20000000-0000-4000-8000-000000000003'::uuid, 'south.member@demo.test', 'Sara South (Member)'),
    ('20000000-0000-4000-8000-000000000004'::uuid, 'south.reviewer@demo.test', 'Omar South (Reviewer)')
)
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  email_change_token_current,
  phone_change,
  phone_change_token,
  reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000',
  demo_account.user_id,
  'authenticated',
  'authenticated',
  demo_account.email_address,
  extensions.crypt('demo-password', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', demo_account.display_name),
  now(),
  now(),
  '', '', '', '', '', '', '', ''
from demo_accounts as demo_account;

insert into auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  gen_random_uuid(),
  demo_user.id,
  demo_user.id::text,
  jsonb_build_object('sub', demo_user.id::text, 'email', demo_user.email, 'email_verified', true),
  'email',
  now(),
  now(),
  now()
from auth.users as demo_user
where demo_user.email like '%@demo.test';

insert into public.user_profiles (user_id, display_name, email_address)
select demo_user.id, demo_user.raw_user_meta_data ->> 'display_name', demo_user.email
from auth.users as demo_user
where demo_user.email like '%@demo.test';

insert into public.workspace_memberships (user_id, workspace_id, workspace_role) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'member'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'reviewer'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'member'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'reviewer');
