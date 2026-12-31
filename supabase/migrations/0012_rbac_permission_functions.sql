-- Centralizes the RBAC permission matrix in a handful of security-definer
-- functions, so every RLS policy and RPC checks the same logic instead of
-- repeating role lists inline. Written in plpgsql so the bodies below can
-- reference the `employees` table before it exists (created in migration
-- 0013) — Postgres only validates a plpgsql body's referenced relations
-- the first time it actually executes, not at CREATE FUNCTION time, and
-- these functions are first called only after 0013 has run. Apply 0011-
-- 0015 together, in order.
--
-- Reversible:
--   drop function if exists employee_role(uuid);
--   drop function if exists is_super_admin(uuid);
--   drop function if exists can_manage_inventory(uuid);
--   drop function if exists can_manage_leads(uuid);
--   drop function if exists can_view_lead(uuid, uuid);
--   drop function if exists can_manage_employees(uuid);
--   drop function if exists can_manage_settings(uuid);
--   (only after dropping every policy/RPC in 0013-0015 that calls them)

-- The legacy 'admin' role (the existing production administrator) is
-- always treated as equivalent to 'super_admin' here, so that account's
-- full access is preserved without migrating its user_roles row.
create or replace function employee_role(_user_id uuid)
returns app_role
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  _role app_role;
begin
  if has_role(_user_id, 'admin') then
    return 'super_admin'::app_role;
  end if;

  select role into _role
  from employees
  where user_id = _user_id and status = 'active';

  return _role;
end;
$$;

create or replace function is_super_admin(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select employee_role(_user_id) = 'super_admin'::app_role;
$$;

create or replace function can_manage_inventory(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select employee_role(_user_id) in ('super_admin'::app_role, 'inventory_manager'::app_role);
$$;

create or replace function can_manage_leads(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select employee_role(_user_id) in ('super_admin'::app_role, 'sales_manager'::app_role);
$$;

-- A sales rep may only see/act on leads assigned to them; a sales manager
-- or super admin may see/act on any lead. _assigned_to is the lead row's
-- assigned_to column (added in migration 0014), passed in rather than
-- looked up here so this stays a pure, inlinable check usable directly in
-- an RLS USING/WITH CHECK clause.
create or replace function can_view_lead(_user_id uuid, _assigned_to uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    can_manage_leads(_user_id)
    or (employee_role(_user_id) = 'sales_rep'::app_role and _assigned_to = _user_id);
$$;

-- Team Management, the activity log, and website settings are super-admin
-- only — explicitly excluded for every other role, including inventory
-- and sales managers, per the requested permission matrix.
create or replace function can_manage_employees(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_super_admin(_user_id);
$$;

create or replace function can_manage_settings(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_super_admin(_user_id);
$$;
