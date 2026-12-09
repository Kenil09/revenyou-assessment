-- Members submit invoice text: item + immutable source + audit event in one transaction.

-- Members submit invoice text. Limits are documented in the README and mirrored in
-- src/config/index.ts.
create function public.submit_invoice_for_review(
  submitted_source_text text,
  submitted_original_file_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  calling_user_id uuid := auth.uid();
  calling_membership public.workspace_memberships;
  created_invoice_item_id uuid;
begin
  if calling_user_id is null then
    raise exception using errcode = 'P0001', message = 'UNAUTHENTICATED';
  end if;

  select * into calling_membership
  from public.workspace_memberships
  where user_id = calling_user_id;

  if calling_membership.user_id is null then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN',
      detail = 'You are not a member of any workspace.';
  end if;

  if calling_membership.workspace_role <> 'member' then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN',
      detail = 'Only workspace members can submit invoices.';
  end if;

  if submitted_source_text is null or char_length(btrim(submitted_source_text)) = 0 then
    raise exception using errcode = 'P0001', message = 'SOURCE_TEXT_EMPTY';
  end if;

  if char_length(submitted_source_text) > 20000 or octet_length(submitted_source_text) > 65536 then
    raise exception using errcode = 'P0001', message = 'SOURCE_TEXT_TOO_LARGE';
  end if;

  insert into public.invoice_items (workspace_id, submitted_by_user_id)
  values (calling_membership.workspace_id, calling_user_id)
  returning id into created_invoice_item_id;

  insert into public.invoice_sources (
    invoice_item_id,
    source_text,
    source_character_count,
    source_byte_count,
    source_sha256_hex,
    original_file_name
  )
  values (
    created_invoice_item_id,
    submitted_source_text,
    char_length(submitted_source_text),
    octet_length(submitted_source_text),
    encode(extensions.digest(convert_to(submitted_source_text, 'UTF8'), 'sha256'), 'hex'),
    nullif(btrim(submitted_original_file_name), '')
  );

  insert into public.audit_events (invoice_item_id, workspace_id, actor_user_id, event_type, event_details)
  values (
    created_invoice_item_id,
    calling_membership.workspace_id,
    calling_user_id,
    'invoice_submitted',
    jsonb_build_object(
      'source_character_count', char_length(submitted_source_text),
      'original_file_name', nullif(btrim(submitted_original_file_name), '')
    )
  );

  return created_invoice_item_id;
end;
$$;

revoke execute on function public.submit_invoice_for_review(text, text) from public, anon;
grant execute on function public.submit_invoice_for_review(text, text) to authenticated;
