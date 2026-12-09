-- Enumerations shared by the tables and functions.

create type public.workspace_role as enum ('member', 'reviewer');

create type public.invoice_item_status as enum (
  'submitted',
  'needs_review',
  'ai_failed',
  'approved',
  'rejected'
);

create type public.extraction_mode as enum ('live', 'fixture');

create type public.extraction_outcome as enum ('succeeded', 'failed');

create type public.extraction_error_category as enum (
  'timeout',
  'provider_error',
  'malformed_output',
  'schema_invalid',
  'no_fixture',
  'configuration_error'
);

create type public.reviewer_decision_kind as enum ('approved', 'rejected');

create type public.audit_event_type as enum (
  'invoice_submitted',
  'extraction_succeeded',
  'extraction_failed',
  'corrections_saved',
  'item_approved',
  'item_rejected'
);
