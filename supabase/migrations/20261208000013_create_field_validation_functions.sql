-- Field rules shared by corrections and decisions (mirrors the zod schemas in the app).

create function internal.is_valid_iso_calendar_date(candidate_date_text text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if candidate_date_text is null or candidate_date_text !~ '^\d{4}-\d{2}-\d{2}$' then
    return false;
  end if;
  return to_char(candidate_date_text::date, 'YYYY-MM-DD') = candidate_date_text;
exception
  when others then
    return false;
end;
$$;

-- Returns the names of fields that block approval; an empty array means approvable.
create function internal.list_unapprovable_invoice_fields(final_field_values jsonb)
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  invalid_field_names text[] := array[]::text[];
  total_payable_json jsonb;
  due_date_json jsonb;
begin
  if final_field_values is null or jsonb_typeof(final_field_values) <> 'object' then
    return array['supplier_name', 'invoice_reference', 'currency_code', 'total_payable_minor_units'];
  end if;

  if jsonb_typeof(final_field_values -> 'supplier_name') is distinct from 'string'
     or char_length(btrim(final_field_values ->> 'supplier_name')) = 0 then
    invalid_field_names := array_append(invalid_field_names, 'supplier_name');
  end if;

  if jsonb_typeof(final_field_values -> 'invoice_reference') is distinct from 'string'
     or char_length(btrim(final_field_values ->> 'invoice_reference')) = 0 then
    invalid_field_names := array_append(invalid_field_names, 'invoice_reference');
  end if;

  if jsonb_typeof(final_field_values -> 'currency_code') is distinct from 'string'
     or (final_field_values ->> 'currency_code') !~ '^[A-Z]{3}$' then
    invalid_field_names := array_append(invalid_field_names, 'currency_code');
  end if;

  total_payable_json := final_field_values -> 'total_payable_minor_units';
  if jsonb_typeof(total_payable_json) is distinct from 'number'
     or (total_payable_json #>> '{}') !~ '^\d+$'
     or (total_payable_json #>> '{}')::numeric > 9223372036854775807 then
    invalid_field_names := array_append(invalid_field_names, 'total_payable_minor_units');
  end if;

  due_date_json := final_field_values -> 'due_date';
  if due_date_json is not null
     and jsonb_typeof(due_date_json) <> 'null'
     and not (
       jsonb_typeof(due_date_json) = 'string'
       and internal.is_valid_iso_calendar_date(due_date_json #>> '{}')
     ) then
    invalid_field_names := array_append(invalid_field_names, 'due_date');
  end if;

  return invalid_field_names;
end;
$$;

revoke execute on function internal.is_valid_iso_calendar_date(text) from public, anon, authenticated;
revoke execute on function internal.list_unapprovable_invoice_fields(jsonb) from public, anon, authenticated;
