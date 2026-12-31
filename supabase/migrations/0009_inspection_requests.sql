-- Dedicated inspection-request support, built on the existing quote-form
-- flow rather than a separate booking platform: a lead can now be flagged
-- as an inspection request with a customer-indicated preferred date.
-- Both columns are nullable/defaulted, so every existing lead row is
-- unaffected (is_inspection_request defaults to false, preferred_visit_date
-- stays null).
--
-- Reversible:
--   alter table leads
--     drop column if exists is_inspection_request,
--     drop column if exists preferred_visit_date;

alter table leads
  add column if not exists is_inspection_request boolean not null default false,
  add column if not exists preferred_visit_date date;
