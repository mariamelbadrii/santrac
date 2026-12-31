-- Narrow, permission-checked RPCs for the handful of actions that don't
-- fit a simple table-level RLS policy: marking equipment sold without
-- granting a sales manager full inventory-edit rights, approving/rejecting
-- equipment under the publication-approval workflow, and managing
-- employee role/status/removal (which must never be something a user can
-- do to their own row). Every one of these is SECURITY DEFINER with an
-- explicit permission check as its first statement, and every one logs to
-- activity_log — so the audit trail covers exactly the actions the review
-- requirements call out.
--
-- Reversible:
--   drop function if exists assign_lead(uuid, uuid);
--   drop function if exists mark_equipment_sold(uuid);
--   drop function if exists approve_equipment(uuid, boolean);
--   drop function if exists set_employee_status(uuid, text);
--   drop function if exists remove_employee_access(uuid);
--   drop function if exists update_employee_role(uuid, app_role);

create or replace function assign_lead(_lead_id uuid, _assignee uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not can_manage_leads(auth.uid()) then
    raise exception 'Only a sales manager can assign leads.';
  end if;

  if _assignee is not null and employee_role(_assignee) is null then
    raise exception 'That user is not an active employee.';
  end if;

  update leads set assigned_to = _assignee where id = _lead_id;

  perform log_activity('lead_assigned', 'lead', _lead_id::text, jsonb_build_object('assigned_to', _assignee));
end;
$$;

create or replace function mark_equipment_sold(_equipment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (can_manage_inventory(auth.uid()) or can_manage_leads(auth.uid())) then
    raise exception 'You do not have permission to mark equipment as sold.';
  end if;

  update equipment
  set availability = 'sold', status = 'sold'
  where id = _equipment_id;

  perform log_activity('equipment_marked_sold', 'equipment', _equipment_id::text, null);
end;
$$;

create or replace function approve_equipment(_equipment_id uuid, _approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_super_admin(auth.uid()) then
    raise exception 'Only a super admin can approve or reject equipment.';
  end if;

  if _approve then
    update equipment set approval_status = 'approved', published = true where id = _equipment_id;
  else
    update equipment set approval_status = 'rejected', published = false where id = _equipment_id;
  end if;

  perform log_activity(
    case when _approve then 'equipment_approved' else 'equipment_rejected' end,
    'equipment',
    _equipment_id::text,
    null
  );
end;
$$;

create or replace function set_employee_status(_user_id uuid, _status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_super_admin(auth.uid()) then
    raise exception 'Only a super admin can change employee status.';
  end if;

  if _status not in ('active', 'suspended') then
    raise exception 'Invalid status.';
  end if;

  if _user_id = auth.uid() then
    raise exception 'You cannot change your own status.';
  end if;

  update employees set status = _status where user_id = _user_id;

  perform log_activity(
    case when _status = 'active' then 'employee_reactivated' else 'employee_suspended' end,
    'employee',
    _user_id::text,
    null
  );
end;
$$;

-- Distinct from suspension: deletes the employee's elevated-access row
-- entirely (and any legacy admin grant) rather than just toggling status.
-- Reversible only by inviting the person again.
create or replace function remove_employee_access(_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_super_admin(auth.uid()) then
    raise exception 'Only a super admin can remove employee access.';
  end if;

  if _user_id = auth.uid() then
    raise exception 'You cannot remove your own access.';
  end if;

  delete from employees where user_id = _user_id;
  delete from user_roles where user_id = _user_id and role = 'admin';

  perform log_activity('employee_access_removed', 'employee', _user_id::text, null);
end;
$$;

create or replace function update_employee_role(_user_id uuid, _role app_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_super_admin(auth.uid()) then
    raise exception 'Only a super admin can change employee roles.';
  end if;

  if _user_id = auth.uid() then
    raise exception 'You cannot change your own role.';
  end if;

  if _role = 'admin'::app_role then
    raise exception 'admin is a legacy role and cannot be assigned here; use super_admin.';
  end if;

  update employees set role = _role where user_id = _user_id;

  perform log_activity('employee_role_changed', 'employee', _user_id::text, jsonb_build_object('role', _role));
end;
$$;

-- Defense in depth: Postgres grants EXECUTE on new functions to PUBLIC by
-- default, which would let anon reach these over PostgREST's rpc/
-- endpoint (each function's own permission check would still reject the
-- call, since auth.uid() is null for anon, but there's no reason to let
-- an unauthenticated request reach that far at all).
revoke execute on function assign_lead(uuid, uuid) from public;
revoke execute on function mark_equipment_sold(uuid) from public;
revoke execute on function approve_equipment(uuid, boolean) from public;
revoke execute on function set_employee_status(uuid, text) from public;
revoke execute on function remove_employee_access(uuid) from public;
revoke execute on function update_employee_role(uuid, app_role) from public;

grant execute on function assign_lead(uuid, uuid) to authenticated;
grant execute on function mark_equipment_sold(uuid) to authenticated;
grant execute on function approve_equipment(uuid, boolean) to authenticated;
grant execute on function set_employee_status(uuid, text) to authenticated;
grant execute on function remove_employee_access(uuid) to authenticated;
grant execute on function update_employee_role(uuid, app_role) to authenticated;
