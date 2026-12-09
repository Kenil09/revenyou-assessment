-- Server-only: records an extraction attempt and moves the item to needs_review or
-- ai_failed in one transaction.
-- If the item was decided while this attempt was running, the attempt is still kept
-- in the item's history, but the item and its final decision are left untouched.
create function public.record_extraction_attempt(
  target_invoice_item_id uuid,
  attempt_extraction_mode public.extraction_mode,
  attempt_provider_name text,
  outcome_of_attempt public.extraction_outcome,
  attempt_started_at timestamptz,
  requesting_user_id uuid default null,
  attempt_model_name text default null,
  category_of_error public.extraction_error_category default null,
  summary_of_error text default null,
  validated_proposed_field_values jsonb default null,
  provider_response_excerpt text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked_invoice_item public.invoice_items;
  created_attempt_id uuid;
  had_reviewer_draft boolean;
  is_already_decided boolean;
begin
  select * into locked_invoice_item
  from public.invoice_items
  where id = target_invoice_item_id
  for update;

  if locked_invoice_item.id is null then
    raise exception using errcode = 'P0001', message = 'ITEM_NOT_FOUND';
  end if;

  is_already_decided := locked_invoice_item.item_status in ('approved', 'rejected');

  insert into public.extraction_attempts (
    invoice_item_id,
    extraction_mode,
    provider_name,
    model_name,
    attempt_outcome,
    error_category,
    error_summary,
    proposed_field_values,
    raw_provider_response_excerpt,
    requested_by_user_id,
    started_at
  )
  values (
    target_invoice_item_id,
    attempt_extraction_mode,
    attempt_provider_name,
    attempt_model_name,
    outcome_of_attempt,
    category_of_error,
    summary_of_error,
    validated_proposed_field_values,
    left(provider_response_excerpt, 4000),
    requesting_user_id,
    attempt_started_at
  )
  returning id into created_attempt_id;

  had_reviewer_draft := locked_invoice_item.reviewer_draft_field_values is not null;

  if not is_already_decided then
    update public.invoice_items
    set item_status = case when outcome_of_attempt = 'succeeded' then 'needs_review'::public.invoice_item_status
                           else 'ai_failed'::public.invoice_item_status end,
        latest_extraction_attempt_id = created_attempt_id,
        -- A new successful proposal replaces stale drafts so the reviewer sees it.
        reviewer_draft_field_values = case when outcome_of_attempt = 'succeeded' then null
                                           else reviewer_draft_field_values end,
        item_version = item_version + 1,
        updated_at = now()
    where id = target_invoice_item_id;
  end if;

  insert into public.audit_events (invoice_item_id, workspace_id, actor_user_id, event_type, event_details)
  values (
    target_invoice_item_id,
    locked_invoice_item.workspace_id,
    requesting_user_id,
    case when outcome_of_attempt = 'succeeded' then 'extraction_succeeded'::public.audit_event_type
         else 'extraction_failed'::public.audit_event_type end,
    jsonb_strip_nulls(jsonb_build_object(
      'extraction_attempt_id', created_attempt_id,
      'extraction_mode', attempt_extraction_mode,
      'provider_name', attempt_provider_name,
      'model_name', attempt_model_name,
      'error_category', category_of_error,
      'discarded_reviewer_draft',
        case when outcome_of_attempt = 'succeeded' and had_reviewer_draft and not is_already_decided then true end,
      'arrived_after_final_decision', case when is_already_decided then true end
    ))
  );

  return created_attempt_id;
end;
$$;

-- Server only: never callable with a user's JWT.
revoke execute on function public.record_extraction_attempt(
  uuid, public.extraction_mode, text, public.extraction_outcome, timestamptz,
  uuid, text, public.extraction_error_category, text, jsonb, text
) from public, anon, authenticated;
grant execute on function public.record_extraction_attempt(
  uuid, public.extraction_mode, text, public.extraction_outcome, timestamptz,
  uuid, text, public.extraction_error_category, text, jsonb, text
) to service_role;
