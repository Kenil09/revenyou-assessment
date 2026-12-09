-- Workspaces, user profiles and the single workspace membership of each user.

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  workspace_name text not null unique check (char_length(btrim(workspace_name)) > 0),
  created_at timestamptz not null default now()
);

create table public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) > 0),
  email_address text not null,
  created_at timestamptz not null default now()
);

-- One workspace per demo user keeps the access model easy to reason about.
create table public.workspace_memberships (
  user_id uuid primary key references auth.users (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  workspace_role public.workspace_role not null,
  created_at timestamptz not null default now()
);

create index workspace_memberships_workspace_id_index
  on public.workspace_memberships (workspace_id);
