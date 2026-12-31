-- A sales manager needs to see which accounts are active sales reps in
-- order to assign a lead to one of them (Team Management itself stays
-- super-admin only — this grants nothing beyond "see who the reps are").
--
-- Reversible:
--   drop policy if exists "sales managers can read sales reps" on employees;
create policy "sales managers can read sales reps"
  on employees for select
  using (can_manage_leads(auth.uid()) and role = 'sales_rep'::app_role);
