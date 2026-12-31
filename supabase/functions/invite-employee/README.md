# invite-employee

Invites a new Team Management employee: creates their auth account (via
Supabase's Admin API, which emails them an invite/set-password link) and
records their role in the `employees` table. Called from
`/admin/team` by a signed-in super admin — never called directly by the
browser without that session.

This is the one place in the codebase the service-role key is used, and it
never leaves this function — `SUPABASE_SERVICE_ROLE_KEY` is injected
automatically by Supabase into every edge function's environment, the same
way `SUPABASE_URL` is. Nothing to set manually for that part.

Before doing anything privileged, the function independently verifies the
caller's JWT (`admin.auth.getUser(jwt)`) and re-checks
`can_manage_employees(caller.id)` itself — it does not trust the frontend
to have already gated the button, matching the "never rely solely on
hiding navigation buttons" requirement.

## Deploy

```
supabase functions deploy invite-employee
```

## Requirements

- A Supabase project with email sending configured (the built-in SMTP for
  a new project is rate-limited and fine for testing; configure a custom
  SMTP provider in Project Settings → Auth for real invite volume).
- Nothing else — no extra secrets beyond what Supabase injects by default.

## Request

```
POST /functions/v1/invite-employee
Authorization: Bearer <the calling super admin's access token>
Content-Type: application/json

{ "email": "new.hire@example.com", "role": "inventory_manager", "full_name": "Jane Doe" }
```

`role` is one of `super_admin`, `inventory_manager`, `sales_manager`,
`sales_rep` (not the legacy `admin` role — that one is reserved for the
existing production administrator and can't be assigned here).
