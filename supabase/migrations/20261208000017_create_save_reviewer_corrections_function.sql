-- Reviewers save corrections (drafts) with an optimistic version check.

create function public.save_reviewer_corrections(
  target_invoice_item_id uuid,
  expected_item_version integer,
  corrected_field_values jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked_invoice_item public.invoice_items;
  allowed_field_names constant text[] := array[
    'supplier_name', 'invoice_reference', 'currency_code', 'total_payable_minor_units', 'due_date'
  ];
  new_item_version integer;
begin
  locked_invoice_item := internal.lock_invoice_item_for_reviewer(target_invoice_item_id);

  if locked_invoice_item.item_status in ('approved', 'rejected') then
    raise exception using errcode = 'P0001', message = 'ITEM_ALREADY_DECIDED';
  end if;

  -- A successful extraction replaces drafts, so corrections wait until it finishes.
  if locked_invoice_item.item_status = 'submitted' then
    raise exception using errcode = 'P0001', message = 'ITEM_EXTRACTION_IN_PROGRESS';
  end if;

  if locked_invoice_item.item_version <> expected_item_version then
    raise exception using errcode = 'P0001', message = 'ITEM_VERSION_CONFLICT';
  end if;

  if corrected_field_values is null
     or jsonb_typeof(corrected_field_values) <> 'object'
     or exists (
       select 1 from jsonb_object_keys(corrected_field_values) as field_name
       where field_name <> all (allowed_field_names)
     ) then
    raise exception using errcode = 'P0001', message = 'INVALID_INPUT',
      detail = 'Corrections may only contain the five invoice fields.';
  end if;

  update public.invoice_items
  set reviewer_draft_field_values = corrected_field_values,
      item_version = item_version + 1,
      updated_at = now()
  where id = target_invoice_item_id
  returning item_version into new_item_version;

  insert into public.audit_events (invoice_item_id, workspace_id, actor_user_id, event_type, event_details)
  values (
    target_invoice_item_id,
    locked_invoice_item.workspace_id,
    auth.uid(),
    'corrections_saved',
    jsonb_build_object(
      'previous_draft_field_values', locked_invoice_item.reviewer_draft_field_values,
      'corrected_field_values', corrected_field_values
    )
  );

  return new_item_version;
end;
$$;

revoke execute on function public.save_reviewer_corrections(uuid, integer, jsonb) from public, anon;
grant execute on function public.save_reviewer_corrections(uuid, integer, jsonb) to authenticated;
