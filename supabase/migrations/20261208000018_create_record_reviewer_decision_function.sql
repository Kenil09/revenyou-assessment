-- Final approve/reject: decision, approved record, status and audit event in one transaction;
-- idempotent for repeats, conflict for different or stale decisions.

-- Records the final decision, the approved record (when approving), the item status
-- and the audit event in one transaction.
--   * Same decision repeated  -> returns the saved outcome with was_replayed = true.
--   * Different decision      -> ITEM_ALREADY_DECIDED, nothing written.
--   * Stale expected version  -> ITEM_VERSION_CONFLICT, nothing written.
--   * Extraction still running -> ITEM_EXTRACTION_IN_PROGRESS, nothing written.
create function public.record_reviewer_decision(
  target_invoice_item_id uuid,
  expected_item_version integer,
  requested_decision public.reviewer_decision_kind,
  submitted_final_field_values jsonb default null,
  submitted_rejection_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked_invoice_item public.invoice_items;
  existing_decision public.reviewer_decisions;
  reviewed_attempt public.extraction_attempts;
  saved_decision public.reviewer_decisions;
  unapprovable_field_names text[];
  normalized_rejection_reason text := nullif(btrim(coalesce(submitted_rejection_reason, '')), '');
  computed_corrections jsonb := '{}'::jsonb;
  is_same_decision boolean;
begin
  locked_invoice_item := internal.lock_invoice_item_for_reviewer(target_invoice_item_id);

  select * into existing_decision
  from public.reviewer_decisions
  where invoice_item_id = target_invoice_item_id;

  if existing_decision.id is not null then
    is_same_decision := existing_decision.decision = requested_decision
      and (
        (requested_decision = 'approved' and existing_decision.final_field_values = submitted_final_field_values)
        or (requested_decision = 'rejected' and existing_decision.rejection_reason = normalized_rejection_reason)
      );

    if is_same_decision then
      return jsonb_build_object(
        'reviewer_decision_id', existing_decision.id,
        'decision', existing_decision.decision,
        'item_status', locked_invoice_item.item_status,
        'item_version', locked_invoice_item.item_version,
        'was_replayed', true
      );
    end if;

    raise exception using errcode = 'P0001', message = 'ITEM_ALREADY_DECIDED',
      detail = format('This item was already %s.', existing_decision.decision);
  end if;

  if locked_invoice_item.item_version <> expected_item_version then
    raise exception using errcode = 'P0001', message = 'ITEM_VERSION_CONFLICT';
  end if;

  -- Extraction is still running (or stopped without finishing). The reviewer retries
  -- extraction first, which moves the item to needs_review or ai_failed.
  if locked_invoice_item.item_status = 'submitted' then
    raise exception using errcode = 'P0001', message = 'ITEM_EXTRACTION_IN_PROGRESS';
  end if;

  if requested_decision = 'approved' then
    unapprovable_field_names := internal.list_unapprovable_invoice_fields(submitted_final_field_values);
    if cardinality(unapprovable_field_names) > 0 then
      raise exception using errcode = 'P0001', message = 'INVOICE_FIELDS_NOT_APPROVABLE',
        detail = array_to_string(unapprovable_field_names, ',');
    end if;
  else
    if normalized_rejection_reason is null then
      raise exception using errcode = 'P0001', message = 'REJECTION_REASON_REQUIRED';
    end if;
    if char_length(normalized_rejection_reason) > 1000 then
      raise exception using errcode = 'P0001', message = 'INVALID_INPUT',
        detail = 'The rejection reason must be at most 1000 characters.';
    end if;
  end if;

  if locked_invoice_item.latest_extraction_attempt_id is not null then
    select * into reviewed_attempt
    from public.extraction_attempts
    where id = locked_invoice_item.latest_extraction_attempt_id;
  end if;

  if requested_decision = 'approved' then
    select coalesce(jsonb_object_agg(
             final_field.key,
             jsonb_build_object(
               'proposed_value', reviewed_attempt.proposed_field_values -> final_field.key -> 'proposed_value',
               'final_value', final_field.value
             )
           ), '{}'::jsonb)
      into computed_corrections
    from jsonb_each(submitted_final_field_values) as final_field
    where (reviewed_attempt.proposed_field_values -> final_field.key -> 'proposed_value')
          is distinct from final_field.value;
  end if;

  insert into public.reviewer_decisions (
    invoice_item_id,
    decision,
    rejection_reason,
    reviewed_extraction_attempt_id,
    proposal_snapshot,
    reviewer_corrections,
    final_field_values,
    decided_by_user_id
  )
  values (
    target_invoice_item_id,
    requested_decision,
    case when requested_decision = 'rejected' then normalized_rejection_reason end,
    reviewed_attempt.id,
    reviewed_attempt.proposed_field_values,
    computed_corrections,
    case when requested_decision = 'approved' then submitted_final_field_values end,
    auth.uid()
  )
  returning * into saved_decision;

  if requested_decision = 'approved' then
    insert into public.approved_invoice_records (
      invoice_item_id,
      reviewer_decision_id,
      workspace_id,
      supplier_name,
      invoice_reference,
      currency_code,
      total_payable_minor_units,
      due_date,
      approved_by_user_id
    )
    values (
      target_invoice_item_id,
      saved_decision.id,
      locked_invoice_item.workspace_id,
      btrim(submitted_final_field_values ->> 'supplier_name'),
      btrim(submitted_final_field_values ->> 'invoice_reference'),
      submitted_final_field_values ->> 'currency_code',
      (submitted_final_field_values ->> 'total_payable_minor_units')::bigint,
      (submitted_final_field_values ->> 'due_date')::date,
      auth.uid()
    );
  end if;

  update public.invoice_items
  set item_status = requested_decision::text::public.invoice_item_status,
      item_version = item_version + 1,
      updated_at = now()
  where id = target_invoice_item_id;

  insert into public.audit_events (invoice_item_id, workspace_id, actor_user_id, event_type, event_details)
  values (
    target_invoice_item_id,
    locked_invoice_item.workspace_id,
    auth.uid(),
    case when requested_decision = 'approved' then 'item_approved'::public.audit_event_type
         else 'item_rejected'::public.audit_event_type end,
    jsonb_strip_nulls(jsonb_build_object(
      'reviewer_decision_id', saved_decision.id,
      'reviewed_extraction_attempt_id', reviewed_attempt.id,
      'reviewer_corrections', case when requested_decision = 'approved' then computed_corrections end,
      'rejection_reason', saved_decision.rejection_reason
    ))
  );

  return jsonb_build_object(
    'reviewer_decision_id', saved_decision.id,
    'decision', saved_decision.decision,
    'item_status', requested_decision,
    'item_version', locked_invoice_item.item_version + 1,
    'was_replayed', false
  );
end;
$$;

revoke execute on function public.record_reviewer_decision(
  uuid, integer, public.reviewer_decision_kind, jsonb, text
) from public, anon;
grant execute on function public.record_reviewer_decision(
  uuid, integer, public.reviewer_decision_kind, jsonb, text
) to authenticated;
