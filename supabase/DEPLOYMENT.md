# Deploying to the existing production database

This repo's sandbox has no access to your live Supabase project - everything
in this file was verified against a local PostgreSQL instance standing in for
it, never against production. **Run the fingerprint query below yourself
before running anything else.** Do not assume which migrations are already
applied; confirm it.

## Step 0 - find out what's actually applied (read-only, safe to run anytime)

Run this in the Supabase SQL editor (or `psql`) against your **production**
project. It only reads `information_schema`/`pg_catalog` - it changes nothing.

```sql
select
  exists (select 1 from information_schema.tables
          where table_schema = 'public' and table_name = 'leads') as m0001_init,
  exists (select 1 from information_schema.tables
          where table_schema = 'public' and table_name = 'site_settings') as m0002_site_settings,
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'equipment'
            and column_name = 'best_suited_for_en') as m0003_equipment_leads_extensions,
  exists (select 1 from storage.buckets where id = 'equipment-images') as m0004_equipment_image_storage,
  exists (select 1 from information_schema.role_table_grants
          where table_schema = 'public' and table_name = 'equipment'
            and grantee = 'anon' and privilege_type = 'SELECT') as m0005_api_table_grants,
  exists (select 1 from equipment_types where slug = 'telehandler') as m0006_seed_telehandler_category,
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'equipment'
            and column_name = 'model_is_reference') as m0007_model_reference_flag,
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'leads'
            and column_name = 'honeypot') as m0008_lead_spam_protection,
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'leads'
            and column_name = 'is_inspection_request') as m0009_inspection_requests,
  exists (select 1 from pg_proc
          where proname = 'leads_guard'
            and prosrc like '%existing_count%') as m0010_fix_idempotent_lead_rls;
```

Each column is `true` (migration already applied) or `false` (outstanding).
Apply **only** the migration files whose column reads `false`, strictly in
numeric order, starting from the first `false`.

Given this repo's own history, the realistic case for a site that already has
real inventory, an admin account, and customer leads is that **0001-0007 read
`true`** (that's the working baseline) and **0008, 0009, 0010 read `false`**
(spam protection, inspection requests, and a bugfix - all added this round).
Don't assume that, though - some of this may already have been applied by
hand or by a prior session; the query above is the source of truth, not this
paragraph.

## Why "do not blindly rerun 0001-0008" matters here specifically

Migrations differ in how dangerous a redundant rerun is:

- **0001-0004 are NOT safe to rerun** if already applied. They use bare
  `create table`, `create type ... as enum`, and `create policy` with no
  `if not exists` equivalent (Postgres has none for `create policy`) - rerunning
  any of them against a database that already has that object **errors
  immediately** (`relation already exists` / `type already exists` / `policy
  already exists`), and depending on how you run it, may leave a batch
  half-applied.
- **0005-0010 are all written defensively** and are actually safe to rerun
  even if already applied: `grant` is idempotent, `0006` uses
  `on conflict (slug) do nothing`, and `0007`-`0010` all use
  `add column if not exists` / `create or replace function` /
  `drop trigger if exists ... create trigger`. Rerunning any of these against
  a database that already has them is a harmless no-op.

So the real risk is entirely concentrated in 0001-0004 - which is exactly why
you confirm with Step 0 instead of guessing.

## Backup checklist (before touching anything)

1. In the Supabase dashboard: **Database -> Backups** - trigger a manual
   backup (or confirm a recent automatic one exists) and note its timestamp.
2. Export a logical snapshot you can inspect locally regardless of the
   dashboard: `pg_dump --schema-only` and `pg_dump --data-only -t leads -t equipment`
   (or the dashboard's own SQL/CSV export) - specifically the `leads` and
   `equipment` tables, since those hold real customer/inventory data.
3. Confirm you have the connection string / access to run SQL against this
   project before proceeding (you'll need it for Step 0 and for applying
   migrations).

## Deployment order

1. Run Step 0's fingerprint query. Note which migrations read `false`.
2. Apply only those files, in order, via the Supabase SQL editor (paste each
   file's contents and run) or `supabase db push` if the CLI is linked to
   this project.
3. Re-run the Step 0 query - every column should now read `true`.
4. Only then deploy the new frontend build. **Do not deploy the frontend
   first**: `RequestQuoteForm` now submits `honeypot`, `idempotency_key`,
   `is_inspection_request`, and `preferred_visit_date` on every lead -
   if 0008/0009 aren't applied yet, PostgREST will reject every public quote
   submission with "could not find column", taking the lead form down.
5. Smoke-test the live site (see Verification below) before announcing the
   deploy as complete.

## Verification checklist (after migrating, before/after the frontend deploy)

- [ ] Step 0's fingerprint query - all columns `true`.
- [ ] Submit a real test lead through the public Request Quote form - it
      appears in `/admin/leads` with the correct fields, and is not flagged
      `is_suspicious`.
- [ ] Submit the same form again quickly (or refresh and resubmit) - confirm
      no duplicate lead appears (same idempotency key is a no-op).
- [ ] Request an Inspection from an in-stock equipment page - confirm the
      lead shows the "Inspection" badge and preferred date in
      `/admin/leads`.
- [ ] As the existing admin account: mark a test lead spam, then archive it,
      then unarchive it - confirm each change persists after a page reload.
- [ ] Confirm `/admin/data-quality` loads and existing inventory still
      displays correctly (no column mismatch errors in the browser console).
- [ ] Confirm equipment pages, categories, and images still load publicly
      (checks the 0001-0005 grants/RLS baseline wasn't disturbed).
- [ ] Delete/archive the test lead created above once verification is done.

## Rollback

Each new migration documents its own exact reverse in its header comment:

- **0008**: drop `leads_guard_trigger`/`leads_guard()`/the idempotency index,
  then the 5 new `leads` columns (`honeypot`, `idempotency_key`,
  `is_suspicious`, `is_spam`, `archived`).
- **0009**: drop `is_inspection_request`/`preferred_visit_date` from `leads`.
- **0010**: re-running 0008's original `create or replace function
  leads_guard()` block restores the pre-fix behavior (not recommended - it
  reintroduces the RLS error on a retried submission).

If you roll back 0008/0009 after the new frontend is live, roll the frontend
back to the matching prior commit first - the deployed form will otherwise
keep sending columns that no longer exist.

Rolling back 0001-0007 is not something this document covers: those carry
real inventory/leads/admin data, and reversing them means dropping tables.
Do not do this without a verified restore path from your Step 1 backup.

## Required environment variables (no secrets committed)

- `VITE_SUPABASE_URL` - this project's Supabase URL.
- `VITE_SUPABASE_ANON_KEY` - this project's anon/public key (safe for the
  client bundle; it's the anon role whose RLS-restricted access this
  document just verified).
- Optional, admin-overridable at `/admin/settings` instead of env vars if
  preferred: WhatsApp number, phone, email, social links - these already
  live in `site_settings`, not in code.
- The GA4 Measurement ID is hardcoded as the official static snippet in
  `index.html` (not an env var) - confirm it's still the intended ID before
  deploying if you've changed analytics properties.

Nothing above is a secret in the sense of needing to stay out of the client
bundle - the anon key is designed to be public and relies on RLS, which this
document's verification checklist specifically re-confirms still holds.
