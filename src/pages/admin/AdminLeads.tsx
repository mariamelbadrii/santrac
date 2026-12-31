import { useEffect, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { EmployeeRow, LeadRow, LeadStatus } from "@/lib/database.types";
import { whatsappLink } from "@/lib/config";
import { isValidPhone } from "@/lib/phone";
import { useAdminAuth } from "@/lib/auth/AdminAuthContext";
import { Select } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

const statuses: LeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "quoted",
  "negotiating",
  "won",
  "lost",
];

const statusTone: Record<LeadStatus, "brand" | "neutral" | "success" | "warning"> = {
  new: "brand",
  contacted: "neutral",
  qualified: "neutral",
  quoted: "warning",
  negotiating: "warning",
  won: "success",
  lost: "neutral",
};

type DateFilter = "" | "today" | "7d" | "30d";
type TypeFilter = "" | "inspection" | "quote";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatVisitDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" });
}

function matchesDateFilter(iso: string, filter: DateFilter): boolean {
  if (!filter) return true;
  const created = new Date(iso).getTime();
  const days = filter === "today" ? 1 : filter === "7d" ? 7 : 30;
  return created >= Date.now() - days * 24 * 60 * 60 * 1000;
}

export default function AdminLeads() {
  const { permissions } = useAdminAuth();
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [salesReps, setSalesReps] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "">("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("");
  const [showArchived, setShowArchived] = useState(false);

  const fetchLeads = () => {
    setLoading(true);
    setLoadError(null);
    supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          setLoadError(error.message);
          setLoading(false);
          return;
        }
        setLeads(data ?? []);
        setLoading(false);
      });
  };

  useEffect(fetchLeads, []);

  useEffect(() => {
    if (!permissions.manageLeads) return;
    supabase
      .from("employees")
      .select("*")
      .eq("role", "sales_rep")
      .eq("status", "active")
      .then(({ data }) => setSalesReps(data ?? []));
  }, [permissions.manageLeads]);

  const assignLead = async (id: string, assignee: string | null) => {
    const previous = leads.find((lead) => lead.id === id);
    if (!previous) return;

    setStatusError(null);
    setSavingId(id);
    setLeads((prev) => prev.map((lead) => (lead.id === id ? { ...lead, assigned_to: assignee } : lead)));

    const { error } = await supabase.rpc("assign_lead", { _lead_id: id, _assignee: assignee });

    setSavingId(null);
    if (error) {
      setLeads((prev) => prev.map((lead) => (lead.id === id ? previous : lead)));
      setStatusError(error.message);
    }
  };

  const updateLead = async (id: string, patch: Partial<Pick<LeadRow, "status" | "is_spam" | "archived">>) => {
    const previous = leads.find((lead) => lead.id === id);
    if (!previous) return;

    setStatusError(null);
    setSavingId(id);
    // Optimistic update, but only kept if the write actually lands - this
    // is reverted below on any error or on an update that matched zero rows.
    setLeads((prev) => prev.map((lead) => (lead.id === id ? { ...lead, ...patch } : lead)));

    const { data, error } = await supabase
      .from("leads")
      .update(patch)
      .eq("id", id)
      .select()
      .maybeSingle();

    setSavingId(null);

    if (error || !data) {
      setLeads((prev) => prev.map((lead) => (lead.id === id ? previous : lead)));
      setStatusError(error?.message ?? "That change didn't save. Please try again.");
      return;
    }

    // Reconcile with what was actually persisted (e.g. updated_at, if present).
    setLeads((prev) => prev.map((lead) => (lead.id === id ? data : lead)));
  };

  const sources = useMemo(
    () => Array.from(new Set(leads.map((lead) => lead.source).filter((v): v is string => Boolean(v)))).sort(),
    [leads],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (!showArchived && lead.archived) return false;
      const matchesSearch =
        !q ||
        lead.full_name.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.equipment_need.toLowerCase().includes(q);
      const matchesStatus = !statusFilter || lead.status === statusFilter;
      const matchesSource = !sourceFilter || lead.source === sourceFilter;
      const matchesDate = matchesDateFilter(lead.created_at, dateFilter);
      const matchesType =
        !typeFilter || (typeFilter === "inspection" ? lead.is_inspection_request : !lead.is_inspection_request);
      return matchesSearch && matchesStatus && matchesSource && matchesDate && matchesType;
    });
  }, [leads, search, statusFilter, sourceFilter, dateFilter, typeFilter, showArchived]);

  const hasActiveFilters = Boolean(search || statusFilter || sourceFilter || dateFilter || typeFilter || showArchived);
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setSourceFilter("");
    setDateFilter("");
    setTypeFilter("");
    setShowArchived(false);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink-900">Leads</h1>
      <p className="mt-1 text-sm text-ink-500">
        Every Request Quote and Contact submission appears here automatically.
      </p>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="min-w-[14rem] flex-1">
          <label htmlFor="lead-search" className="mb-1 block text-xs font-medium text-ink-600">
            Search
          </label>
          <Input
            id="lead-search"
            placeholder="Name, phone, or equipment…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="lead-status-filter" className="mb-1 block text-xs font-medium text-ink-600">
            Status
          </label>
          <Select
            id="lead-status-filter"
            className="w-auto"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as LeadStatus | "")}
          >
            <option value="">All</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </Select>
        </div>
        {sources.length > 0 && (
          <div>
            <label htmlFor="lead-source-filter" className="mb-1 block text-xs font-medium text-ink-600">
              Source
            </label>
            <Select
              id="lead-source-filter"
              className="w-auto"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="">All</option>
              {sources.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </Select>
          </div>
        )}
        <div>
          <label htmlFor="lead-date-filter" className="mb-1 block text-xs font-medium text-ink-600">
            Date
          </label>
          <Select
            id="lead-date-filter"
            className="w-auto"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateFilter)}
          >
            <option value="">All time</option>
            <option value="today">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </Select>
        </div>
        <div>
          <label htmlFor="lead-type-filter" className="mb-1 block text-xs font-medium text-ink-600">
            Type
          </label>
          <Select
            id="lead-type-filter"
            className="w-auto"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
          >
            <option value="">All</option>
            <option value="inspection">Inspection requests</option>
            <option value="quote">Quote requests</option>
          </Select>
        </div>
        <label className="flex h-11 items-center gap-2 text-sm text-ink-700">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
        {hasActiveFilters && (
          <button onClick={clearFilters} className="h-11 text-sm font-semibold text-brand-600 hover:text-brand-700">
            Clear filters
          </button>
        )}
      </div>

      {statusError && (
        <p className="mt-3 rounded-md bg-brand-50 px-3 py-2 text-sm text-brand-700">
          {statusError}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {loading ? (
          <p className="text-sm text-ink-500">Loading…</p>
        ) : loadError ? (
          <div className="rounded-lg border border-brand-200 bg-brand-50 p-4">
            <p className="text-sm text-brand-700">Couldn't load leads: {loadError}</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={fetchLeads}>
              Retry
            </Button>
          </div>
        ) : leads.length === 0 ? (
          <p className="text-sm text-ink-500">No leads yet.</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-ink-500">No leads match these filters.</p>
        ) : (
          filtered.map((lead) => {
            const canMessage = isValidPhone(lead.phone);
            const waHref = canMessage
              ? whatsappLink(`Hi ${lead.full_name}, thanks for your enquiry about ${lead.equipment_need}.`, lead.phone)
              : null;
            const utm = [lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean);
            const isSaving = savingId === lead.id;

            return (
              <div
                key={lead.id}
                className={`rounded-lg border p-4 ${
                  lead.is_spam || lead.archived ? "border-ink-100 bg-ink-25 opacity-70" : "border-ink-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink-900">{lead.full_name}</p>
                      <Badge tone={statusTone[lead.status]}>{lead.status}</Badge>
                      {lead.is_inspection_request && <Badge tone="brand">Inspection</Badge>}
                      {lead.is_suspicious && <Badge tone="warning">Suspicious</Badge>}
                      {lead.is_spam && <Badge tone="neutral">Spam</Badge>}
                      {lead.archived && <Badge tone="neutral">Archived</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-ink-400">{formatDate(lead.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded border border-ink-200 px-3 text-xs font-semibold text-ink-700 hover:border-emerald-500 hover:text-emerald-600"
                      >
                        <MessageCircle aria-hidden="true" className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    ) : (
                      <span
                        title="This lead has no valid phone number on file"
                        className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded border border-ink-100 px-3 text-xs font-semibold text-ink-300"
                      >
                        <MessageCircle aria-hidden="true" className="h-3.5 w-3.5" />
                        WhatsApp
                      </span>
                    )}
                    {permissions.manageLeads && (
                      <Select
                        value={lead.assigned_to ?? ""}
                        disabled={isSaving}
                        onChange={(e) => assignLead(lead.id, e.target.value || null)}
                        className="h-9 w-auto"
                      >
                        <option value="">Unassigned</option>
                        {salesReps.map((rep) => (
                          <option key={rep.user_id} value={rep.user_id}>
                            {rep.full_name || rep.email}
                          </option>
                        ))}
                      </Select>
                    )}
                    <Select
                      value={lead.status}
                      disabled={isSaving}
                      onChange={(e) => updateLead(lead.id, { status: e.target.value as LeadStatus })}
                      className="h-9 w-auto"
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </Select>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => updateLead(lead.id, { is_spam: !lead.is_spam })}
                      className="h-9 rounded border border-ink-200 px-3 text-xs font-semibold text-ink-700 hover:border-ink-900 disabled:opacity-50"
                    >
                      {lead.is_spam ? "Unmark spam" : "Mark spam"}
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => updateLead(lead.id, { archived: !lead.archived })}
                      className="h-9 rounded border border-ink-200 px-3 text-xs font-semibold text-ink-700 hover:border-ink-900 disabled:opacity-50"
                    >
                      {lead.archived ? "Unarchive" : "Archive"}
                    </button>
                  </div>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-ink-400">Phone</dt>
                    <dd className="text-ink-800" dir="ltr">
                      {lead.phone}
                    </dd>
                  </div>
                  {lead.email && (
                    <div>
                      <dt className="text-xs text-ink-400">Email</dt>
                      <dd className="text-ink-800">{lead.email}</dd>
                    </div>
                  )}
                  {lead.company && (
                    <div>
                      <dt className="text-xs text-ink-400">Company</dt>
                      <dd className="text-ink-800">{lead.company}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs text-ink-400">Location</dt>
                    <dd className="text-ink-800">{lead.location}</dd>
                  </div>
                  {lead.is_inspection_request && (
                    <div>
                      <dt className="text-xs text-ink-400">Preferred visit date</dt>
                      <dd className="text-ink-800">
                        {lead.preferred_visit_date ? formatVisitDate(lead.preferred_visit_date) : "Not specified"}
                      </dd>
                    </div>
                  )}
                  <div className="col-span-2 sm:col-span-4">
                    <dt className="text-xs text-ink-400">Equipment requested</dt>
                    <dd className="text-ink-800">{lead.equipment_need}</dd>
                  </div>
                  {lead.additional_requirements && (
                    <div className="col-span-2 sm:col-span-4">
                      <dt className="text-xs text-ink-400">Message</dt>
                      <dd className="text-ink-800">{lead.additional_requirements}</dd>
                    </div>
                  )}
                </dl>

                {(lead.source || utm.length > 0) && (
                  <p className="mt-3 text-xs text-ink-400">
                    {[lead.source, ...utm].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
