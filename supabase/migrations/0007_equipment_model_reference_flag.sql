-- Distinguishes a verified manufacturer model number (e.g. "JCB 535-140")
-- from an internal stock/reference label that only looks like a model
-- number (e.g. "TCM 6"). The public site must never present the latter as
-- a confirmed model - see src/lib/equipment-presentation.ts for how this
-- flag changes the public title.
--
-- Reversible: `alter table equipment drop column if exists model_is_reference;`
-- Not applied to production from this session - no live project is linked
-- here (see supabase/README.md for how to apply it).
alter table equipment
  add column if not exists model_is_reference boolean not null default false;
