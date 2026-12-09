-- Shared guard for reviewer actions: row lock + workspace reviewer check.

-- Shared guard: locks the item and returns it when the caller is a reviewer in its
-- workspace. Items outside the caller's workspace are reported as not found.
create function internal.lock_invoice_item_for_reviewer(target_invoice_item_id uuid)
returns public.invoice_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  calling_user_id uuid := auth.uid();
  locked_invoice_item public.invoice_items;
  calling_role public.workspace_role;
begin
  if calling_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  select * into locked_invoice_item
  from public.invoice_items
  where id = target_invoice_item_id
  for update;

  if locked_invoice_item.id is null then
    raise exception using errcode = 'P0001', message = 'ITEM_NOT_FOUND';
  end if;

  select workspace_role into calling_role
  from public.workspace_memberships
  where user_id = calling_user_id
    and workspace_id = locked_invoice_item.workspace_id;

  if calling_role is null then
    raise exception using errcode = 'P0001', message = 'ITEM_NOT_FOUND';
  end if;

  if calling_role <> 'reviewer' then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN',
      detail = 'Only reviewers in this workspace can perform this action.';
  end if;

  return locked_invoice_item;
end;
$$;

revoke execute on function internal.lock_invoice_item_for_reviewer(uuid) from public, anon, authenticated;
