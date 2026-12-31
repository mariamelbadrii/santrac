import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { EmployeeRow } from "@/lib/database.types";

// Super-admin only (enforced by the "super admins can read all employees"
// RLS policy — a non-super-admin querying this just gets their own row).
export function useEmployees() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setLoading(true);
    supabase
      .from("employees")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        setEmployees(data ?? []);
        setLoading(false);
      });
  };

  useEffect(refresh, []);

  return { employees, loading, refresh };
}
