import type { ReactNode } from "react";
import { useAdminAuth, type AdminPermissions } from "@/lib/auth/AdminAuthContext";

interface RequirePermissionProps {
  check: keyof AdminPermissions | ((permissions: AdminPermissions) => boolean);
  children: ReactNode;
}

// A second gate inside AdminGuard: AdminGuard only confirms "this account
// is an active employee of some kind" (any of the four roles), this
// confirms the current page's own permission. The database's RLS
// policies are the actual authorization boundary either way — this just
// keeps someone who can't act on a section from landing on a broken,
// silently-failing version of it.
export function RequirePermission({ check, children }: RequirePermissionProps) {
  const { permissions } = useAdminAuth();
  const allowed = typeof check === "function" ? check(permissions) : permissions[check];

  if (!allowed) {
    return (
      <div className="rounded-lg border border-ink-200 bg-white p-6 text-sm">
        <p className="font-semibold text-ink-900">You don't have access to this section.</p>
        <p className="mt-1 text-ink-500">Ask a super admin if you believe this is a mistake.</p>
      </div>
    );
  }

  return <>{children}</>;
}
