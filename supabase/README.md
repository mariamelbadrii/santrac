# SANTRAC database

This directory holds the SQL schema for SANTRAC's backend (Supabase /
Lovable Cloud).

**If a production project already exists with real inventory, leads, and an
admin account** (the usual case from here on), do not follow "To connect a
real backend" below — go straight to **`DEPLOYMENT.md`** in this directory,
which starts by having you confirm exactly which migrations are already
applied before touching anything. The "To connect a real backend" section
further down is only for a brand-new, empty project with none of this schema
yet.

## Migrations (apply in order)

1. `0001_init.sql` — `equipment_types`, `equipment`, `leads`, `user_roles`,
   `has_role()`, and the base RLS policies.
2. `0002_site_settings.sql` — the admin-editable `site_settings` singleton
   row (contact/social links).
3. `0003_equipment_and_leads_extensions.sql` — adds `best_suited_for_en/ar`
   to `equipment`, `enabled` to `equipment_types`, `source` to `leads`, and
   the remaining `site_settings` fields (secondary phone, address, hours,
   TikTok/YouTube).
4. `0004_equipment_image_storage.sql` — the `equipment-images` storage
   bucket and its public-read / admin-write policies.
5. `0005_api_table_grants.sql` — explicit `grant`s of table privileges to
   the `anon`/`authenticated` API roles on `equipment`, `equipment_types`,
   `leads`, `site_settings`, and `user_roles`. Without these, PostgREST
   rejects every request with "permission denied for table ..." before RLS
   ever runs — RLS policies stay the authorization layer, these grants only
   open the table-level door PostgREST checks first.
6. `0006_seed_telehandler_category.sql` — seeds the first `equipment_types`
   row (`Telehandler` / `تلي هاندلر`) so existing equipment whose
   `category = 'Telehandler'` (e.g. the JCB 537) has a category to resolve
   against. `/admin/categories` is where you manage this list going
   forward — the admin equipment form has no free-text category fallback
   any more, so every category equipment can use must exist there first.
7. `0007_equipment_model_reference_flag.sql` — adds `model_is_reference`
   (boolean, default false) to `equipment`. Reversible:
   `alter table equipment drop column if exists model_is_reference;`.
   See src/lib/display.ts (`equipmentTitle`, `equipmentReferenceLabel`)
   for how this flag changes public display — it's what lets an internal
   stock label like "TCM 6" be preserved without being shown as a
   verified manufacturer model number.
8. `0008_lead_spam_protection.sql` — adds `honeypot`, `idempotency_key`,
   `is_suspicious`, `is_spam`, `archived` to `leads`, a unique index on
   `idempotency_key`, and a `before insert` trigger (`leads_guard()`) that
   silently drops a submission with a filled honeypot field and flags
   (never blocks) rapid-fire or duplicate-content submissions from the
   same phone number. See "Migration deployment notes" below.
9. `0009_inspection_requests.sql` — adds `is_inspection_request` and
   `preferred_visit_date` to `leads`, for the dedicated "Request an
   Inspection" flow on available equipment. Reversible: drop both columns.
10. `0010_fix_idempotent_lead_rls.sql` — fixes a real bug (found via testing
    against a real Postgres instance, not just reading the SQL): the
    `anon` role resubmitting the same `idempotency_key` via `.upsert(...,
    { onConflict })` hit a row-level-security error, not the intended
    silent no-op, because `anon` can't see the conflicting row under RLS
    to resolve the conflict client-side. Fixed by moving the dedup check
    into the existing `leads_guard()` trigger, which (being
    `security definer`) isn't subject to the caller's RLS view. The
    frontend now submits with a plain `.insert(...)` instead.

## Migration deployment notes (0007-0010)

For an **existing production database**, use `DEPLOYMENT.md` instead of this
section — it has the full backup/verify/rollback checklist and a query to
confirm what's actually applied before you run anything. What follows here
is the short version, useful for a fresh/staging project.

**Order.** Apply strictly in numeric order — 0008 adds columns that
`leads_guard()` reads/writes, so it cannot run before 0007 in principle,
and in practice neither depends on 0001-0006 beyond the base tables
already existing. 0009 is independent of 0007/0008 (just more `leads`
columns) but is numbered after them since it was written later. 0010
replaces 0008's trigger function and must run after it.

**Backward compatibility.** All four are purely additive:
- 0007 adds one column with a default, so every existing `equipment` row
  is automatically `model_is_reference = false` (today's actual display
  behavior) — no backfill needed, nothing existing changes.
- 0008 adds columns with defaults (`is_suspicious`/`is_spam`/`archived`
  default `false`; `honeypot`/`idempotency_key` default `null`) and a
  trigger that only runs on *new* inserts — existing leads are untouched.
  The app code was updated at the same time to send `honeypot` and
  `idempotency_key` on every submission; until 0008 is applied, those
  extra fields in the insert payload would be rejected by PostgREST with
  "could not find column" — **apply 0008 before deploying this version of
  the frontend**, or the public quote form will error on submit.
- 0009 adds two more `leads` columns, both defaulted/nullable — same
  "apply before deploying this frontend version" rule applies, since the
  inspection-request flow also sends these on every submission.
- 0010 only replaces a function body (`create or replace`) — no schema
  change, nothing to backfill.

**Verified locally.** All four were applied and exercised against a real
local PostgreSQL 16 instance (not just read) before being committed —
honeypot rejection, rate-limit flagging, duplicate-content flagging,
idempotency key dedup (including the RLS bug 0010 fixes, reproduced and
confirmed fixed against real `anon`/`authenticated` roles), a clean lead
staying unflagged, and inspection-request fields round-tripping correctly.

**Rollback:**
```sql
-- 0010 (restores the pre-fix, buggy behavior - not recommended other
-- than to exactly undo this change)
-- re-run 0008's original `create or replace function leads_guard()` block

-- 0009
alter table leads
  drop column if exists is_inspection_request,
  drop column if exists preferred_visit_date;

-- 0008
drop trigger if exists leads_guard_trigger on leads;
drop function if exists leads_guard();
drop index if exists leads_idempotency_key_idx;
alter table leads
  drop column if exists honeypot,
  drop column if exists idempotency_key,
  drop column if exists is_suspicious,
  drop column if exists is_spam,
  drop column if exists archived;

-- 0007
alter table equipment drop column if exists model_is_reference;
```
Rolling back 0008/0009 without also reverting the frontend means new quote
submissions will fail (the client still sends the newer columns) — roll
back the deployed frontend to the matching prior commit first, or re-add
the columns instead of dropping them.

## To connect a real backend

1. Create a Supabase project (directly, or via Lovable Cloud).
2. Apply all ten migrations above, in order — via the Supabase SQL editor
   (paste each file's contents and run) or the CLI:
   ```
   supabase db push
   ```
3. Create 1–2 admin users in Supabase Auth (dashboard → Authentication →
   Users → Add user), then grant each the `admin` role:
   ```sql
   insert into user_roles (user_id, role) values ('<auth-user-uuid>', 'admin');
   ```
   There is no public admin signup and no self-promotion path — this
   insert, done by whoever has direct database access, is the only way to
   create an admin account.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` (see
   `.env.example` at the repo root).
5. (Optional) Set up the new-lead email notification — see
   `supabase/functions/notify-new-lead/README.md`. Leads save correctly
   without this step; it only adds the email alert.

Until step 4, the site builds and runs, but any Supabase calls (equipment
listing, lead submission, admin login) fail gracefully rather than throw.

## Uploaded images

Equipment photos uploaded from `/admin/inventory` go to the
`equipment-images` storage bucket created by migration 0004. It's public
for reads (so equipment photos load on the public site) and locked to
admin accounts for writes.
