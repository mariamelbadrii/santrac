-- Team Management storage: one row per employee (role + active/suspended
-- state), plus a shared activity log every privileged action writes to.
--
-- Reversible:
--   drop trigger if exists employees_block_self_escalation on employees;
--   drop function if exists block_self_escalation();
--   drop function if exists log_activity(text, text, text, jsonb);
--   drop table if exists activity_log;
--   drop table if exists employees;

-- ---------------------------------------------------------------------------
-- employees: role + status per authenticated user. Separate from the
-- legacy user_roles table (left untouched so the existing administrator's
-- row and has_role(uid,'admin') keep working unmodified everywhere).
-- ---------------------------------------------------------------------------
create table employees (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role app_role not null,
  status text not null default 'active' check (status in ('active', 'suspended')),
  invited_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table employees enable row level security;

create trigger employees_set_updated_at
  before update on employees
  for each row execute function set_updated_at();

-- Prevents a user from changing their own role/status/invited_by, however
-- the change is attempted (direct table write, or through an otherwise
-- permissive policy) — this is enforced even for a super_admin acting on
-- their own row, closing the self-privilege-escalation path at the
-- database level rather than relying on application code to refuse it.
create or replace function block_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and auth.uid() = new.user_id then
    if new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.invited_by is distinct from old.invited_by
    then
      raise exception 'You cannot change your own role or status.';
    end if;
  end if;
  return new;
end;
$$;

create trigger employees_block_self_escalation
  before update on employees
  for each row execute function block_self_escalation();

-- RLS policies below call can_manage_employees(), defined in migration
-- 0012 (applied before this one).
create policy "employees can read their own row"
  on employees for select
  using (auth.uid() = user_id);

create policy "super admins can read all employees"
  on employees for select
  using (can_manage_employees(auth.uid()));

create policy "super admins can manage employees"
  on employees for insert
  with check (can_manage_employees(auth.uid()));

create policy "super admins can update employees"
  on employees for update
  using (can_manage_employees(auth.uid()))
  with check (can_manage_employees(auth.uid()));

create policy "super admins can remove employees"
  on employees for delete
  using (can_manage_employees(auth.uid()));

-- ---------------------------------------------------------------------------
-- activity_log: append-only audit trail for privileged actions (equipment
-- changes, lead assignment, employee management, equipment approval).
-- ---------------------------------------------------------------------------
create table activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id),
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  changes jsonb,
  created_at timestamptz not null default now()
);

alter table activity_log enable row level security;

create policy "super admins can read activity log"
  on activity_log for select
  using (can_manage_employees(auth.uid()));

-- No insert/update/delete policy for any client role: every row is written
-- exclusively by log_activity(), a security-definer function called from
-- the other security-definer RPCs in migration 0015, so entries cannot be
-- forged or edited by any authenticated client regardless of role.
create or replace function log_activity(
  _action text,
  _entity_type text,
  _entity_id text,
  _changes jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into activity_log (actor_id, actor_email, action, entity_type, entity_id, changes)
  values (
    auth.uid(),
    (select email from auth.users where id = auth.uid()),
    _action,
    _entity_type,
    _entity_id,
    _changes
  );
end;
$$;

-- Backfill: any existing holder of the legacy 'admin' role becomes a
-- super_admin employee row, so the current administrator shows up in
-- Team Management with full access preserved — no change to user_roles,
-- no change to how has_role(uid,'admin') behaves.
insert into employees (user_id, email, full_name, role, status)
select
  ur.user_id,
  coalesce(u.email, 'unknown'),
  null,
  'super_admin',
  'active'
from user_roles ur
join auth.users u on u.id = ur.user_id
where ur.role = 'admin'
on conflict (user_id) do nothing;
