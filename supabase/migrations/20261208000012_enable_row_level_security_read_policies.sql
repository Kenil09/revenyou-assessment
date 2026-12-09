-- Read-only RLS policies. There are deliberately no write policies.

alter table public.workspaces enable row level security;
alter table public.user_profiles enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.invoice_items enable row level security;
alter table public.invoice_sources enable row level security;
alter table public.extraction_attempts enable row level security;
alter table public.reviewer_decisions enable row level security;
alter table public.approved_invoice_records enable row level security;
alter table public.audit_events enable row level security;

create policy "members can read their own workspace"
  on public.workspaces for select to authenticated
  using (internal.workspace_role_of_current_user(id) is not null);

create policy "users can read profiles in their workspace"
  on public.user_profiles for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.workspace_memberships as profile_membership
      where profile_membership.user_id = user_profiles.user_id
        and internal.workspace_role_of_current_user(profile_membership.workspace_id) is not null
    )
  );

create policy "users can read memberships in their workspace"
  on public.workspace_memberships for select to authenticated
  using (internal.workspace_role_of_current_user(workspace_id) is not null);

create policy "members read own items, reviewers read workspace items"
  on public.invoice_items for select to authenticated
  using (
    internal.workspace_role_of_current_user(workspace_id) = 'reviewer'
    or (
      submitted_by_user_id = (select auth.uid())
      and internal.workspace_role_of_current_user(workspace_id) is not null
    )
  );

create policy "readers of an item can read its source"
  on public.invoice_sources for select to authenticated
  using (internal.current_user_can_read_invoice_item(invoice_item_id));

create policy "readers of an item can read its extraction attempts"
  on public.extraction_attempts for select to authenticated
  using (internal.current_user_can_read_invoice_item(invoice_item_id));

create policy "readers of an item can read its decision"
  on public.reviewer_decisions for select to authenticated
  using (internal.current_user_can_read_invoice_item(invoice_item_id));

create policy "readers of an item can read its approved record"
  on public.approved_invoice_records for select to authenticated
  using (internal.current_user_can_read_invoice_item(invoice_item_id));

create policy "readers of an item can read its audit events"
  on public.audit_events for select to authenticated
  using (internal.current_user_can_read_invoice_item(invoice_item_id));

-- Defence in depth: remove the default write grants Supabase gives API roles.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke all on all tables in schema public from anon;
