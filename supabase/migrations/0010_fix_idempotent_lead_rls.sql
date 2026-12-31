-- Fixes a real bug found via end-to-end testing against a local Postgres
-- instance: INSERT ... ON CONFLICT (idempotency_key) DO NOTHING - what
-- RequestQuoteForm's previous supabase-js .upsert(...) call translated to -
-- requires the inserting role to be able to see the conflicting row under
-- RLS. The anon role submitting a public lead cannot (leads intentionally
-- has no public-read policy), so on a genuine conflict - e.g. a retried
-- network request resubmitting the same idempotency_key - Postgres raised
-- "new row violates row-level security policy for table leads" instead of
-- the intended silent no-op. In practice this meant a slow network retry
-- or double form-submit surfaced as an error to the customer instead of
-- quietly succeeding once.
--
-- Fix: move idempotency-key deduplication into the existing SECURITY
-- DEFINER leads_guard() trigger (the same technique already used for the
-- honeypot check), which runs with the function owner's privileges and so
-- can see prior leads regardless of the calling role's RLS-restricted
-- view. The client now submits with a plain .insert(...) rather than
-- .upsert(..., { onConflict }) - see RequestQuoteForm.tsx. The unique
-- index on idempotency_key (added in 0008) is kept as a database-level
-- backstop against a genuine race between two near-simultaneous identical
-- submissions; the client treats that rare unique-violation (Postgres
-- error code 23505) as a benign duplicate, not a failure.
--
-- Reversible: re-running 0008's `create or replace function leads_guard()`
-- block restores the previous body (and the previous, buggy behavior).
-- This migration does not touch the trigger, index, or columns, so 0008's
-- own rollback instructions still fully remove this feature if needed.

create or replace function leads_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
  duplicate_count integer;
  existing_count integer;
begin
  if NEW.honeypot is not null and btrim(NEW.honeypot) <> '' then
    return null;
  end if;

  -- Idempotent resubmission: a lead with this exact client-generated key
  -- already exists - silently no-op instead of inserting a second row.
  if NEW.idempotency_key is not null then
    select count(*) into existing_count
    from leads
    where idempotency_key = NEW.idempotency_key;
    if existing_count > 0 then
      return null;
    end if;
  end if;

  select count(*) into recent_count
  from leads
  where phone = NEW.phone
    and created_at > now() - interval '10 minutes';
  if recent_count >= 2 then
    NEW.is_suspicious := true;
  end if;

  select count(*) into duplicate_count
  from leads
  where phone = NEW.phone
    and equipment_need = NEW.equipment_need
    and created_at > now() - interval '2 minutes';
  if duplicate_count > 0 then
    NEW.is_suspicious := true;
  end if;

  return NEW;
end;
$$;
