-- Spam/duplicate protection for public lead submissions (Contact + Request
-- a Quote). Enforced at the database level so it applies regardless of
-- submission path -- the real public form, or a bot hitting the PostgREST
-- endpoint directly, bypassing any client-side JS entirely.
--
-- Nothing here ever hard-rejects a plausible enquiry or deletes anything:
-- only an unambiguous bot signal (a filled honeypot field, which no real
-- visitor ever fills) skips the insert; everything else is saved and
-- merely flagged for admin review via is_suspicious. Admins can mark a
-- flagged lead as spam or archive it (both reversible, neither deletes
-- the row) from /admin/leads.
--
-- Reversible:
--   drop trigger if exists leads_guard_trigger on leads;
--   drop function if exists leads_guard();
--   drop index if exists leads_idempotency_key_idx;
--   alter table leads
--     drop column if exists honeypot,
--     drop column if exists idempotency_key,
--     drop column if exists is_suspicious,
--     drop column if exists is_spam,
--     drop column if exists archived;

alter table leads
  add column if not exists honeypot text,
  add column if not exists idempotency_key uuid,
  add column if not exists is_suspicious boolean not null default false,
  add column if not exists is_spam boolean not null default false,
  add column if not exists archived boolean not null default false;

-- Lets a resubmission of the exact same client-generated key (e.g. a
-- network retry or a double form-submit) safely no-op via
-- `.upsert(payload, { onConflict: 'idempotency_key', ignoreDuplicates: true })`
-- instead of creating a second lead. A plain (non-partial) unique index is
-- required for Postgres to use it as an ON CONFLICT target; NULL values
-- (older rows, or any insert path that doesn't supply a key) are exempt
-- from uniqueness automatically -- standard SQL NULL semantics, not a
-- partial predicate -- so this doesn't constrain rows without a key.
create unique index if not exists leads_idempotency_key_idx
  on leads (idempotency_key);

-- security definer (matching has_role()'s existing pattern) so this can
-- always see prior leads for its own rate-limit/duplicate check, regardless
-- of the invoking role's RLS-restricted view of the table (the public
-- "anon" role submitting a lead cannot itself read leads back).
create or replace function leads_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
  duplicate_count integer;
begin
  -- Honeypot: a real visitor never sees or fills this field. Any
  -- non-empty value is an unambiguous bot signal, so the row is simply
  -- never inserted -- not an error, just silently skipped, consistent
  -- with "nothing is deleted" since nothing was ever saved.
  if NEW.honeypot is not null and btrim(NEW.honeypot) <> '' then
    return null;
  end if;

  -- Rate limiting: flag (never block) a phone number submitting
  -- unusually often in a short window. A genuinely interested customer
  -- enquiring a few times in a row is still saved -- it's just marked
  -- for a human to glance at. This row itself hasn't been inserted yet
  -- (BEFORE INSERT), so recent_count is the number of *prior* rows —
  -- >= 2 prior means this is the 3rd-or-later submission.
  select count(*) into recent_count
  from leads
  where phone = NEW.phone
    and created_at > now() - interval '10 minutes';
  if recent_count >= 2 then
    NEW.is_suspicious := true;
  end if;

  -- Duplicate content: the same phone number submitting the same
  -- equipment_need again within a short window, independent of the
  -- idempotency key (that only covers an exact client-side retry) --
  -- catches a script that varies the key but resends the same content.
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

drop trigger if exists leads_guard_trigger on leads;
create trigger leads_guard_trigger
  before insert on leads
  for each row execute function leads_guard();
