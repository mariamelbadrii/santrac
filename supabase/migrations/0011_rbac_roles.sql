-- Adds the four RBAC role values needed by Team Management. Kept in its
-- own migration, with nothing else in the file, because a new enum value
-- added by ALTER TYPE ... ADD VALUE cannot safely be compared/used in the
-- same transaction that adds it on every execution path (SQL editor runs
-- a pasted script as one implicit transaction). Migrations 0012+ are the
-- first to reference these values, by which point this has committed.
--
-- The existing 'admin' value is untouched and keeps its current meaning
-- and behavior everywhere (has_role(uid, 'admin') keeps working exactly
-- as before) — this purely adds new values alongside it. No existing row
-- changes role as a result of this migration.
--
-- Reversible: Postgres cannot drop a single enum value in place. To
-- fully reverse, you would recreate app_role without these values and
-- rewrite every column using them — only do this if nothing has ever
-- used the new roles. In practice, treat this migration as safe to leave
-- in place even if the rest of the RBAC feature is rolled back; dropping
-- migrations 0012-0015 (see their own headers) deletes the tables/columns
-- that give these values any effect.
alter type app_role add value if not exists 'super_admin';
alter type app_role add value if not exists 'inventory_manager';
alter type app_role add value if not exists 'sales_manager';
alter type app_role add value if not exists 'sales_rep';
