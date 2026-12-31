-- Applies the RBAC permission matrix to the tables the public site and
-- admin already use, adds the columns the equipment-approval workflow and
-- per-rep lead assignment need, and starts logging changes to those
-- tables into activity_log.
--
-- Every existing policy this migration replaces used
-- has_role(auth.uid(), 'admin') as its sole check; that check still
-- passes for the existing administrator (is_super_admin() treats 'admin'
-- and 'super_admin' as equivalent), so nothing changes for that account.
--
-- Reversible:
--   drop trigger if exists leads_guard_assignment on leads;
--   drop function if exists guard_lead_assignment();
--   drop trigger if exists equipment_guard_publish on equipment;
--   drop function if exists guard_equipment_publish();
--   drop trigger if exists equipment_log_changes on equipment;
--   drop trigger if exists leads_log_changes on leads;
--   drop function if exists log_equipment_change();
--   drop function if exists log_lead_change();
--   alter table leads drop column if exists assigned_to;
--   alter table equipment drop column if exists approval_status;
--   alter table site_settings drop column if exists require_equipment_approval;
--   -- then recreate the policies this migration drops, exactly as they
--   -- were in migrations 0001-0004, to fully restore prior behavior.

-- ---------------------------------------------------------------------------
-- New columns
-- ---------------------------------------------------------------------------
alter table leads
  add column if not exists assigned_to uuid references auth.users (id);

alter table equipment
  add column if not exists approval_status text not null default 'approved'
    check (approval_status in ('pending', 'approved', 'rejected'));

alter table site_settings
  add column if not exists require_equipment_approval boolean not null default false;

-- ---------------------------------------------------------------------------
-- equipment: inventory managers (and super admins) can write; sales
-- managers/reps keep read access to the full catalogue (not just
-- published rows) so they can work leads against unpublished/incoming
-- stock; the public read policy is unchanged.
-- ---------------------------------------------------------------------------
drop policy if exists "admins can manage equipment" on equipment;
drop policy if exists "public can read published equipment" on equipment;

create policy "public can read published equipment"
  on equipment for select
  using (
    published = true
    or is_super_admin(auth.uid())
    or can_manage_inventory(auth.uid())
    or can_manage_leads(auth.uid())
    or employee_role(auth.uid()) = 'sales_rep'::app_role
  );

create policy "inventory managers can manage equipment"
  on equipment for insert
  with check (can_manage_inventory(auth.uid()));

create policy "inventory managers can update equipment"
  on equipment for update
  using (can_manage_inventory(auth.uid()))
  with check (can_manage_inventory(auth.uid()));

create policy "inventory managers can delete equipment"
  on equipment for delete
  using (can_manage_inventory(auth.uid()));

-- A sales manager has no direct INSERT/UPDATE/DELETE policy on equipment
-- at all — "mark equipment as sold" is the one inventory action in their
-- permission matrix, and mark_equipment_sold() (migration 0015) is a
-- narrow, security-definer RPC that performs exactly that single column
-- change and nothing else, regardless of what a client sends it. This
-- matches "never rely solely on hiding navigation buttons": a sales
-- manager who bypassed the UI could still only ever call that one RPC,
-- never edit other equipment fields, leads, employees, or settings.

-- Equipment publication approval workflow: when site_settings.
-- require_equipment_approval is on, any attempt to set published = true
-- by someone who is not a super admin is redirected into a pending-review
-- state instead of silently publishing. A super admin's own writes always
-- bypass this (so they can still publish directly), and approve_equipment()
-- in migration 0015 is the only way to move a pending row to published.
create or replace function guard_equipment_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _require_approval boolean;
  _previously_approved boolean;
begin
  select require_equipment_approval into _require_approval from site_settings where id = 1;

  if not coalesce(_require_approval, false) or is_super_admin(auth.uid()) then
    return new;
  end if;

  if new.published = true then
    _previously_approved := tg_op = 'UPDATE' and old.approval_status = 'approved' and old.published = true;
    if not _previously_approved then
      new.published := false;
      new.approval_status := 'pending';
    end if;
  end if;

  return new;
end;
$$;

create trigger equipment_guard_publish
  before insert or update on equipment
  for each row execute function guard_equipment_publish();

create or replace function log_equipment_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform log_activity(
    case when tg_op = 'INSERT' then 'equipment_created' else 'equipment_updated' end,
    'equipment',
    new.id::text,
    jsonb_build_object(
      'before', case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
      'after', to_jsonb(new)
    )
  );
  return new;
end;
$$;

create trigger equipment_log_changes
  after insert or update on equipment
  for each row execute function log_equipment_change();

-- ---------------------------------------------------------------------------
-- equipment_types: same write audience as equipment ("manage categories").
-- ---------------------------------------------------------------------------
drop policy if exists "admins can manage equipment types" on equipment_types;

create policy "inventory managers can manage equipment types"
  on equipment_types for all
  using (can_manage_inventory(auth.uid()))
  with check (can_manage_inventory(auth.uid()));

-- ---------------------------------------------------------------------------
-- leads: sales managers manage/assign all leads; sales reps see and
-- update only leads assigned to them; reassignment (changing assigned_to)
-- is restricted to sales managers/super admins even for a row a rep can
-- otherwise update.
-- ---------------------------------------------------------------------------
drop policy if exists "admins can read leads" on leads;
drop policy if exists "admins can update leads" on leads;

create policy "employees can read permitted leads"
  on leads for select
  using (can_view_lead(auth.uid(), assigned_to));

create policy "employees can update permitted leads"
  on leads for update
  using (can_view_lead(auth.uid(), assigned_to))
  with check (can_view_lead(auth.uid(), assigned_to));

create or replace function guard_lead_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.assigned_to is distinct from old.assigned_to and not can_manage_leads(auth.uid()) then
    raise exception 'Only a sales manager can reassign a lead.';
  end if;
  return new;
end;
$$;

create trigger leads_guard_assignment
  before update on leads
  for each row execute function guard_lead_assignment();

create or replace function log_lead_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform log_activity(
    'lead_updated',
    'lead',
    new.id::text,
    jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new))
  );
  return new;
end;
$$;

create trigger leads_log_changes
  after update on leads
  for each row execute function log_lead_change();

-- ---------------------------------------------------------------------------
-- site_settings: website configuration stays super-admin only — explicitly
-- excluded for inventory and sales managers per the requested matrix.
-- ---------------------------------------------------------------------------
drop policy if exists "admins can manage site settings" on site_settings;

create policy "super admins can manage site settings"
  on site_settings for all
  using (can_manage_settings(auth.uid()))
  with check (can_manage_settings(auth.uid()));

-- ---------------------------------------------------------------------------
-- storage: equipment photo uploads follow the same audience as equipment
-- writes (inventory managers + super admins).
-- ---------------------------------------------------------------------------
drop policy if exists "admins can upload equipment images" on storage.objects;
drop policy if exists "admins can update equipment images" on storage.objects;
drop policy if exists "admins can delete equipment images" on storage.objects;

create policy "inventory managers can upload equipment images"
  on storage.objects for insert
  with check (bucket_id = 'equipment-images' and can_manage_inventory(auth.uid()));

create policy "inventory managers can update equipment images"
  on storage.objects for update
  using (bucket_id = 'equipment-images' and can_manage_inventory(auth.uid()));

create policy "inventory managers can delete equipment images"
  on storage.objects for delete
  using (bucket_id = 'equipment-images' and can_manage_inventory(auth.uid()));
