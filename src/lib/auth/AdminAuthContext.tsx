import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export type EmployeeRole =
  | "super_admin"
  | "inventory_manager"
  | "sales_manager"
  | "sales_rep";

export interface AdminPermissions {
  manageInventory: boolean;
  manageLeads: boolean;
  manageEmployees: boolean;
  manageSettings: boolean;
  isSuperAdmin: boolean;
  isSalesRep: boolean;
}

function permissionsForRole(role: EmployeeRole | null): AdminPermissions {
  return {
    manageInventory: role === "super_admin" || role === "inventory_manager",
    manageLeads: role === "super_admin" || role === "sales_manager",
    manageEmployees: role === "super_admin",
    manageSettings: role === "super_admin",
    isSuperAdmin: role === "super_admin",
    isSalesRep: role === "sales_rep",
  };
}

interface AdminAuthContextValue {
  session: Session | null;
  // Resolved via employee_role(), which already treats the legacy single
  // 'admin' role (has_role(uid,'admin')) as equivalent to 'super_admin' —
  // see supabase/migrations/0012_rbac_permission_functions.sql. null means
  // this account is not an active employee (never invited, suspended, or
  // access removed) and should not get into /admin at all.
  role: EmployeeRole | null;
  permissions: AdminPermissions;
  loading: boolean;
  roleError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<EmployeeRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleError, setRoleError] = useState<string | null>(null);
  // Tracks which user's role has already been resolved, so `loading` never
  // flips to false between a session becoming available and its role check
  // completing (that gap is what let AdminGuard redirect too early).
  const checkedUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const applySession = async (nextSession: Session | null) => {
      setSession(nextSession);

      if (!nextSession) {
        checkedUserId.current = null;
        setRole(null);
        setRoleError(null);
        setLoading(false);
        return;
      }

      if (checkedUserId.current === nextSession.user.id) {
        setLoading(false);
        return;
      }

      setLoading(true);
      const { data, error } = await supabase.rpc("employee_role", {
        _user_id: nextSession.user.id,
      });
      if (cancelled) return;
      checkedUserId.current = nextSession.user.id;
      setRole(error ? null : (data as EmployeeRole | null));
      setRoleError(error?.message ?? null);
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => applySession(data.session));

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        applySession(nextSession);
      },
    );

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signIn: AdminAuthContextValue["signIn"] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AdminAuthContext.Provider
      value={{
        session,
        role,
        permissions: permissionsForRole(role),
        loading,
        roleError,
        signIn,
        signOut,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used within AdminAuthProvider");
  return ctx;
}
