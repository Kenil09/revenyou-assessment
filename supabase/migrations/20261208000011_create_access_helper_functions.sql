-- Workspace role and item visibility checks used by RLS policies and write functions.

create function internal.workspace_role_of_current_user(target_workspace_id uuid)
returns public.workspace_role
language sql
stable
security definer
set search_path = ''
as $$
  select membership.workspace_role
  from public.workspace_memberships as membership
  where membership.user_id = auth.uid()
    and membership.workspace_id = target_workspace_id;
$$;

create function internal.current_user_can_read_invoice_item(target_invoice_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.invoice_items as item
    join public.workspace_memberships as membership
      on membership.workspace_id = item.workspace_id
     and membership.user_id = auth.uid()
    where item.id = target_invoice_item_id
      and (
        membership.workspace_role = 'reviewer'
        or item.submitted_by_user_id = auth.uid()
      )
  );
$$;

revoke execute on function internal.workspace_role_of_current_user(uuid) from public, anon;
revoke execute on function internal.current_user_can_read_invoice_item(uuid) from public, anon;

-- Row level security policies call these as the signed-in user.
grant execute on function internal.workspace_role_of_current_user(uuid) to authenticated;
grant execute on function internal.current_user_can_read_invoice_item(uuid) to authenticated;
