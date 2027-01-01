# Deploying to the existing production database

This repo's sandbox has no access to your live Supabase project - everything
in this file was verified against a local PostgreSQL instance standing in for
it, never against production. **Run the fingerprint query below yourself
before running anything else.** Do not assume which migrations are already
applied; confirm it.

## Confirmed production setup

- **Hosting:** Vercel, project `santrac`, domain `www.santracforklift.com`.
- **Source branch:** `claude/new-session-fnm24j` (the GitHub repo's own
  default branch is unrelated to this - Vercel deploys from this branch
  regardless of which one GitHub shows as default).
- **Deploy method:** Vercel CLI.
- **Live commit at time of writing:** `dfc0624` ("Move GA4 to the official
  static snippet in index.html"). This repo's `HEAD` is 5 commits ahead of
  that (`0676ea8`, `80bb984`, `3394ed5`, `7db29ee`, `ae6b237`), which matters
  for Step 0 below: `dfc0624` predates migration **0007**, not just 0009 -
  so don't assume 0007 is already applied either. Confirm everything with
  the fingerprint query, not by inference from commit history.
- A Vercel deploy and a Supabase migration are two independent actions -
  deploying the frontend does not apply any SQL, and applying SQL does not
  deploy the frontend. See "Deployment order" below for which must happen
  first and why.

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
            and prosrc like '%existing_count%') as m0010_fix_idempotent_lead_rls,
  exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
          where t.typname = 'app_role' and e.enumlabel = 'super_admin') as m0011_rbac_roles,
  exists (select 1 from pg_proc where proname = 'employee_role') as m0012_rbac_permission_functions,
  exists (select 1 from information_schema.tables
          where table_schema = 'public' and table_name = 'employees') as m0013_rbac_employees_and_activity_log,
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'equipment'
            and column_name = 'approval_status') as m0014_rbac_rls_and_columns,
  exists (select 1 from pg_proc where proname = 'assign_lead') as m0015_rbac_rpc_functions,
  exists (select 1 from information_schema.role_table_grants
          where table_schema = 'public' and table_name = 'employees'
            and grantee = 'authenticated' and privilege_type = 'SELECT') as m0016_rbac_table_grants,
  exists (select 1 from pg_policies
          where schemaname = 'public' and tablename = 'employees'
            and policyname = 'sales managers can read sales reps') as m0017_rbac_sales_manager_rep_visibility;
```

Each column is `true` (migration already applied) or `false` (outstanding).
Apply **only** the migration files whose column reads `false`, strictly in
numeric order, starting from the first `false`.

Given this repo's own history, the realistic case for a site that already has
real inventory, an admin account, and customer leads is that **0001-0007 read
`true`** (that's the working baseline) and **0008 through 0017 read `false`**
(spam protection, inspection requests, a bugfix, and the full RBAC/Team
Management rollout - all added across this and the prior round). Don't assume
that, though - some of this may already have been applied by hand or by a
prior session; the query above is the source of truth, not this paragraph.

## RBAC migrations (0011-0017) - read this before applying them

This round adds four new employee roles (Super Admin, Inventory Manager,
Sales Manager, Sales Representative), a `employees` table, an `activity_log`
audit trail, an optional equipment-approval workflow, and a `Team Management`
admin page. It does **not** touch or migrate the existing `user_roles` table
or the existing admin account's `admin` role - `employee_role()` (0012)
treats `has_role(uid,'admin') = true` as equivalent to `'super_admin'`
everywhere, so **your existing admin login keeps working unchanged**, and
0013 additionally backfills an `employees` row for that account so it shows
up correctly in Team Management too.

Three things make this batch different from 0008-0010 and worth calling out
explicitly:

1. **0011 is irreversible.** It runs `alter type app_role add value`. Postgres
   has no supported way to drop an enum value once added (short of recreating
   the type from scratch and migrating every column that uses it) - once
   applied, there is no clean rollback for 0011 specifically. This is a
   one-way door; it does not affect or risk any existing data, but confirm
   you're ready before running it.
2. **The frontend now hard-depends on `employee_role()` existing.** Unlike
   0008/0009 (which only broke the quote form if skipped), this frontend
   build calls `supabase.rpc("employee_role", ...)` on every admin page load
   to resolve the signed-in account's role - if 0011-0017 aren't applied yet,
   **admin login will fail for everyone, including the existing admin**, the
   moment this new frontend is deployed. Apply all of 0011-0017 (in numeric
   order - 0012 depends on 0011's enum values, 0013 depends on 0012's
   functions, and so on) and confirm the fingerprint query above reads `true`
   for all seven **before** deploying this frontend build.
3. **A new Edge Function needs deploying separately from the SQL
   migrations**: `supabase/functions/invite-employee`. It's what Team
   Management calls to invite a new employee (it uses the service-role key,
   which Supabase injects automatically for edge functions - nothing to
   configure, and it is never present in the frontend bundle). Deploy it with
   `supabase functions deploy invite-employee` (or via the dashboard) at the
   same time as the SQL migrations. Team Management's employee list, role
   changes, suspend/reactivate, and remove-access all work without it (they're
   plain RPCs) - only the "Invite employee" button needs it.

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
- **0011-0017 are a mix.** 0011 (`alter type ... add value if not exists`) is
  safe to rerun. 0012, 0015 (`create or replace function`), 0014 and 0016's
  `add column if not exists`/`grant` statements, and 0013's backfill `insert
  ... on conflict do nothing` are all safe to rerun. The one exception is
  `create policy` in 0013/0014/0017 (same limitation as 0001-0004) - rerunning
  a migration that already ran will error on `policy already exists`. If you
  do need to reapply one of these files after a partial failure, drop the
  specific policies it creates first (each file lists them), or restore from
  backup and start the batch over rather than guessing which half applied.

So the real risk is concentrated in 0001-0004 and the `create policy`
statements in 0013/0014/0017 - which is exactly why you confirm with Step 0
instead of guessing.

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
3. If 0011-0017 were applied, also deploy the edge function:
   `supabase functions deploy invite-employee` (see the RBAC section above).
4. Re-run the Step 0 query - every column should now read `true`.
5. Only then deploy the new frontend build. **Do not deploy the frontend
   first**: `RequestQuoteForm` now submits `honeypot`, `idempotency_key`,
   `is_inspection_request`, and `preferred_visit_date` on every lead -
   if 0008/0009 aren't applied yet, PostgREST will reject every public quote
   submission with "could not find column", taking the lead form down. More
   urgently, every admin page now calls `employee_role()` on load - if
   0011-0017 aren't applied yet, **admin login breaks entirely**, including
   for the existing admin account.
6. Smoke-test the live site (see Verification below) before announcing the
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
- [ ] Log in as the existing admin account - confirm it still gets full
      access (dashboard shows every section: Inventory, Categories, Leads,
      Team Management, Activity Log, Settings) and nothing was lost.
- [ ] Open `/admin/team` as that account - confirm it appears in the list as
      `Super Admin` / `Active` (the 0013 backfill), and that inviting a test
      employee works end-to-end (requires the `invite-employee` function to
      be deployed - see Step 3 of Deployment order).
- [ ] Change the test employee's role, suspend them, reactivate them, then
      remove their access - confirm each action persists after a reload and
      appears in `/admin/activity-log`.
- [ ] If you intend to use the equipment-approval workflow, turn it on at
      `/admin/settings`, then confirm a non-super-admin publishing or editing
      equipment lands it in "Pending approval" rather than going live, and
      that approving it from Inventory publishes it.
- [ ] Remove the test employee's access (or delete their auth user) once
      verification is done, the same way you cleaned up the test lead.

## Rollback

### Frontend (Vercel) - fast and safe, do this first if anything looks wrong

Vercel keeps every previous deployment. Rolling the frontend back does not
touch the database and takes effect in seconds:

```
vercel rollback
```

(or, in the Vercel dashboard: Deployments -> find the previous production
deployment (`dfc0624`) -> "..." -> Promote to Production). This is always
the first move if something looks wrong after deploying - it's cheap,
instant, and buys time to investigate the database side without customers
seeing a broken site.

**Important ordering note:** because this deploy also jumps the DB forward
through migrations 0007-0017, a frontend-only rollback after those have been
applied leaves the database schema ahead of what the rolled-back frontend
(`dfc0624`) expects. That specific combination is harmless - `dfc0624`'s code
never references any column/table/function added by 0007-0017, so it simply
ignores them - but don't go further and roll the database back too unless
you actually need to (see the per-migration notes below first).

### Database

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

- **0007**: `alter table equipment drop column if exists model_is_reference;`
  (safe - it's a single additive column with a default, nothing else reads
  or depends on it existing).

Rolling back 0001-0006 is not something this document covers: those carry
real inventory/leads/admin data, and reversing them means dropping tables.
Do not do this without a verified restore path from your Step 1 backup.

**0011-0017 (RBAC):** roll the frontend back to the prior commit **first** -
once reverted, it stops calling `employee_role()` or any of the new RPCs, so
the existing admin keeps working via the old `has_role()` check regardless of
what you do next with these migrations.

- 0017: `drop policy "sales managers can read sales reps" on employees;`
- 0016: `revoke select, insert, update, delete on employees from
  authenticated; revoke select on activity_log from authenticated;`
- 0015: `drop function assign_lead, mark_equipment_sold, approve_equipment,
  set_employee_status, remove_employee_access, update_employee_role;`
- 0014: drop the triggers and policies it created, then
  `alter table leads drop column assigned_to; alter table equipment drop
  column approval_status; alter table site_settings drop column
  require_equipment_approval;` - note this also means re-creating the
  pre-0014 policies on `equipment`/`equipment_types`/`leads`/`site_settings`/
  `storage.objects` from 0001-0005, since 0014 replaced them.
- 0013: `drop table activity_log; drop table employees;` (this permanently
  discards the audit trail and any employee accounts created since - export
  them first if you need the history).
- 0012: `drop function employee_role, is_super_admin, can_manage_inventory,
  can_manage_leads, can_view_lead, can_manage_employees, can_manage_settings;`
- 0011: **cannot be cleanly rolled back** (see the RBAC section above) - the
  added enum values (`super_admin`, `inventory_manager`, `sales_manager`,
  `sales_rep`) stay on `app_role` even if everything else above is reverted.
  This is harmless on its own (unused enum values don't affect `admin` or
  existing behavior), so in practice there's rarely a reason to undo it.

Do all of the above only after rolling the frontend back and confirming the
existing admin can still log in via the old path - and only on a database you
have a fresh backup of, since 0013's drop is irreversible without one.

## Required environment variables (no secrets committed)

**Confirmed: this round (0007-0017, including all of RBAC) introduces no new
environment variables.** `src/lib/config.ts` was checked directly - the set
below is unchanged from what's presumably already configured in Vercel's
project settings today.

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

The one new piece of backend configuration this round adds is the
`invite-employee` edge function, and it needs **no manual env var setup at
all** - it calls `Deno.env.get("SUPABASE_URL")` / `SUPABASE_SERVICE_ROLE_KEY`,
both of which Supabase injects automatically into every edge function at
deploy time. There is nothing to add in Vercel for this - it's entirely a
Supabase-side deploy (`supabase functions deploy invite-employee`).
