// Supabase Edge Function: invites a new employee account for Team
// Management. Creating an auth user requires the Supabase Admin API,
// which requires the service-role key — this is the one place that key
// is ever used, and it only ever runs here, server-side, never shipped
// to the client (see CLAUDE.md / the RBAC security requirements).
//
// Deploy with:
//   supabase functions deploy invite-employee
//
// Uses the service role key and URL Supabase injects automatically into
// every edge function (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) — nothing
// extra to configure.
//
// Call from the client with supabase.functions.invoke("invite-employee",
// { body: { email, role, full_name } }) while signed in as a super admin;
// the caller's JWT is forwarded automatically and verified below before
// anything privileged happens.

import { createClient } from "jsr:@supabase/supabase-js@2";

interface InviteBody {
  email: string;
  role: "super_admin" | "inventory_manager" | "sales_manager" | "sales_rep";
  full_name?: string;
}

const ALLOWED_ROLES = new Set(["super_admin", "inventory_manager", "sales_manager", "sales_rep"]);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  const authHeader = req.headers.get("Authorization");
  const jwt = authHeader?.replace(/^Bearer\s+/i, "");
  if (!jwt) {
    return new Response(JSON.stringify({ error: "Missing Authorization header" }), { status: 401 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // Verify the caller's JWT ourselves rather than trusting any
  // client-supplied id — this is what stands between this endpoint and
  // an unauthenticated stranger inviting themselves as super_admin.
  const { data: callerData, error: callerError } = await admin.auth.getUser(jwt);
  if (callerError || !callerData.user) {
    return new Response(JSON.stringify({ error: "Invalid session" }), { status: 401 });
  }
  const caller = callerData.user;

  const { data: canManage, error: permError } = await admin.rpc("can_manage_employees", {
    _user_id: caller.id,
  });
  if (permError || !canManage) {
    return new Response(JSON.stringify({ error: "Only a super admin can invite employees." }), {
      status: 403,
    });
  }

  let body: InviteBody;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body" }), { status: 400 });
  }

  if (!body.email || !ALLOWED_ROLES.has(body.role)) {
    return new Response(
      JSON.stringify({ error: "A valid email and role are required (admin is a legacy role; use super_admin)." }),
      { status: 400 },
    );
  }

  const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
    body.email,
  );
  if (inviteError || !inviteData.user) {
    return new Response(JSON.stringify({ error: inviteError?.message ?? "Invite failed" }), {
      status: 502,
    });
  }

  const { error: employeeError } = await admin.from("employees").insert({
    user_id: inviteData.user.id,
    email: body.email,
    full_name: body.full_name ?? null,
    role: body.role,
    status: "active",
    invited_by: caller.id,
  });
  if (employeeError) {
    return new Response(JSON.stringify({ error: employeeError.message }), { status: 500 });
  }

  await admin.from("activity_log").insert({
    actor_id: caller.id,
    actor_email: caller.email,
    action: "employee_invited",
    entity_type: "employee",
    entity_id: inviteData.user.id,
    changes: { email: body.email, role: body.role },
  });

  return new Response(JSON.stringify({ user_id: inviteData.user.id }), { status: 200 });
});
