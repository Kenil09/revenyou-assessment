-- Sources, attempts, decisions, approved records and audit events are append-only,
-- and decided items are final. Even the service role cannot change them in place.

create function internal.reject_modification_of_append_only_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = 'P0001',
    message = 'APPEND_ONLY_ROW',
    detail = format('%s rows cannot be updated or deleted.', tg_table_name);
end;
$$;

create trigger invoice_sources_are_immutable
  before update or delete on public.invoice_sources
  for each row execute function internal.reject_modification_of_append_only_row();

create trigger extraction_attempts_are_immutable
  before update or delete on public.extraction_attempts
  for each row execute function internal.reject_modification_of_append_only_row();

create trigger reviewer_decisions_are_immutable
  before update or delete on public.reviewer_decisions
  for each row execute function internal.reject_modification_of_append_only_row();

create trigger approved_invoice_records_are_immutable
  before update or delete on public.approved_invoice_records
  for each row execute function internal.reject_modification_of_append_only_row();

create trigger audit_events_are_immutable
  before update or delete on public.audit_events
  for each row execute function internal.reject_modification_of_append_only_row();

-- A final decision can never be undone by changing the item's status.
create function internal.prevent_changes_to_decided_invoice_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.item_status in ('approved', 'rejected') then
    raise exception using
      errcode = 'P0001',
      message = 'ITEM_ALREADY_DECIDED',
      detail = 'A decided invoice item cannot be changed.';
  end if;
  return new;
end;
$$;

create trigger decided_invoice_items_are_final
  before update on public.invoice_items
  for each row execute function internal.prevent_changes_to_decided_invoice_item();

create trigger decided_invoice_items_cannot_be_deleted
  before delete on public.invoice_items
  for each row execute function internal.reject_modification_of_append_only_row();
