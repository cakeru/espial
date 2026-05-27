"use client";

import { useState, useEffect, useCallback } from "react";
import AdminHeader from "../components/AdminHeader";

type AuditEntry = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
  reason: string | null;
  ip_address: string | null;
  created_at: string;
  admin_name: string | null;
  admin_email: string | null;
};

type Filters = {
  entityType: string;
  action: string;
  from: string;
  to: string;
};

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatActionLabel(action: string) {
  return action
    .replace(/\./g, " — ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatEntityType(type: string) {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function ActionBadge({ action }: { action: string }) {
  const cat = action.split(".")[0];
  const colors: Record<string, string> = {
    provider: "bg-tertiary-container text-on-tertiary-container",
    consumer: "bg-secondary-container text-on-secondary-container",
    review: "bg-primary/10 text-primary",
    payout: "bg-surface-container-highest text-on-surface-variant",
    settings: "bg-error/5 text-error",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-label font-bold ${
        colors[cat] ?? "bg-surface-container text-on-surface-variant"
      }`}
    >
      {formatActionLabel(action)}
    </span>
  );
}

function JsonDiff({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> | null }) {
  const [open, setOpen] = useState(false);

  if (!before && !after) return <span className="text-on-surface-variant text-xs italic">No state snapshots</span>;

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="text-xs font-label font-bold text-primary hover:underline flex items-center gap-1"
      >
        <span className="material-symbols-outlined text-[14px]">{open ? "expand_less" : "expand_more"}</span>
        {open ? "Hide details" : "View details"}
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {!!before && (
            <div>
              <p className="text-xs font-label font-bold text-on-surface-variant mb-1 uppercase tracking-wider">Before</p>
              <pre className="text-xs font-mono bg-surface-container p-2 rounded-lg overflow-x-auto max-h-48 text-on-surface-variant">
                {JSON.stringify(before, null, 2)}
              </pre>
            </div>
          )}
          {!!after && (
            <div>
              <p className="text-xs font-label font-bold text-on-surface-variant mb-1 uppercase tracking-wider">After</p>
              <pre className="text-xs font-mono bg-surface-container p-2 rounded-lg overflow-x-auto max-h-48 text-on-surface-variant">
                {JSON.stringify(after, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AuditLogPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filterOptions, setFilterOptions] = useState<{
    entityTypes: string[];
    actions: string[];
    admins: { id: string; name: string; email: string }[];
  }>({ entityTypes: [], actions: [], admins: [] });

  const [filters, setFilters] = useState<Filters>({
    entityType: "",
    action: "",
    from: "",
    to: "",
  });
  const [selectedAdmin, setSelectedAdmin] = useState("");

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      if (filters.entityType) params.set("entityType", filters.entityType);
      if (filters.action) params.set("action", filters.action);
      if (selectedAdmin) params.set("adminId", selectedAdmin);
      if (filters.from) params.set("from", filters.from);
      if (filters.to) params.set("to", filters.to);

      const res = await fetch(`/admin/v1/audit?${params.toString()}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("espial_token")}` },
      });
      const data = await res.json();
      setEntries(data.entries ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch (err) {
      console.error("Failed to fetch audit log", err);
    } finally {
      setLoading(false);
    }
  }, [page, filters, selectedAdmin]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  useEffect(() => {
    fetch("/admin/v1/audit/filters", {
      headers: { Authorization: `Bearer ${localStorage.getItem("espial_token")}` },
    })
      .then((r) => r.json())
      .then(setFilterOptions)
      .catch(console.error);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [filters, selectedAdmin]);

  function clearFilters() {
    setFilters({ entityType: "", action: "", from: "", to: "" });
    setSelectedAdmin("");
    setPage(1);
  }

  const hasActiveFilters =
    filters.entityType || filters.action || filters.from || filters.to || selectedAdmin;

  return (
    <>
      <AdminHeader title="Audit Trail" breadcrumb="Admin Portal" />

      <main className="px-8 py-8 space-y-6">

        {/* Filters */}
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-5">
          <div className="flex flex-wrap items-end gap-4">
            {/* Entity Type */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Entity</label>
              <select
                value={filters.entityType}
                onChange={(e) => setFilters((f) => ({ ...f, entityType: e.target.value }))}
                className="bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 text-sm font-body text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 min-w-[140px]"
              >
                <option value="">All entities</option>
                {filterOptions.entityTypes.map((t) => (
                  <option key={t} value={t}>{formatEntityType(t)}</option>
                ))}
              </select>
            </div>

            {/* Action */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Action</label>
              <select
                value={filters.action}
                onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}
                className="bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 text-sm font-body text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 min-w-[160px]"
              >
                <option value="">All actions</option>
                {filterOptions.actions.map((a) => (
                  <option key={a} value={a}>{formatActionLabel(a)}</option>
                ))}
              </select>
            </div>

            {/* Admin */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Admin</label>
              <select
                value={selectedAdmin}
                onChange={(e) => setSelectedAdmin(e.target.value)}
                className="bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 text-sm font-body text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 min-w-[160px]"
              >
                <option value="">All admins</option>
                {filterOptions.admins.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>

            {/* Date range */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">From</label>
              <input
                type="date"
                value={filters.from}
                onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))}
                className="bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 text-sm font-body text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">To</label>
              <input
                type="date"
                value={filters.to}
                onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))}
                className="bg-surface-container border border-outline-variant/20 rounded-xl px-3 py-2 text-sm font-body text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>

            {/* Clear */}
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="px-4 py-2 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-xs hover:bg-surface-container active:scale-95 transition-all"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          {/* Header info */}
          <div className="px-6 py-4 border-b border-outline-variant/10 flex items-center justify-between">
            <p className="text-sm font-label font-bold text-on-surface-variant">
              {total} {total === 1 ? "entry" : "entries"}
              {hasActiveFilters && " (filtered)"}
            </p>
          </div>

          {/* Loading state */}
          {loading && (
            <div className="px-6 py-16 text-center">
              <span className="text-on-surface-variant text-sm font-label">Loading audit log…</span>
            </div>
          )}

          {/* Empty state */}
          {!loading && entries.length === 0 && (
            <div className="px-6 py-16 text-center">
              <span className="material-symbols-outlined text-5xl opacity-20 text-on-surface block mb-3">
                history
              </span>
              <p className="font-label font-bold text-sm text-on-surface-variant">No audit entries found</p>
              {hasActiveFilters && (
                <p className="text-xs text-on-surface-variant mt-1">Try adjusting your filters</p>
              )}
            </div>
          )}

          {/* Table */}
          {!loading && entries.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-outline-variant/10">
                    <th className="text-left px-6 py-3 text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Timestamp</th>
                    <th className="text-left px-6 py-3 text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Admin</th>
                    <th className="text-left px-6 py-3 text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Action</th>
                    <th className="text-left px-6 py-3 text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Entity</th>
                    <th className="text-left px-6 py-3 text-xs font-label font-bold text-on-surface-variant uppercase tracking-wider">Reason / Changes</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className={`border-b border-outline-variant/5 hover:bg-surface-container-low transition-colors ${
                        idx % 2 === 0 ? "bg-surface" : "bg-surface-container-lowest"
                      }`}
                    >
                      <td className="px-6 py-4 text-sm text-on-surface font-body whitespace-nowrap">
                        {formatDateTime(entry.created_at)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-sm font-label font-bold text-on-surface">
                            {entry.admin_name ?? "System"}
                          </span>
                          {entry.admin_email && (
                            <span className="text-xs text-on-surface-variant">{entry.admin_email}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <ActionBadge action={entry.action} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm text-on-surface font-body">
                            {formatEntityType(entry.entity_type)}
                          </span>
                          {entry.entity_id && (
                            <span className="text-xs font-mono text-on-surface-variant truncate max-w-[120px] block">
                              {entry.entity_id.slice(0, 8)}…
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 min-w-[200px]">
                        <div className="flex flex-col gap-1">
                          {entry.reason && (
                            <p className="text-sm text-on-surface font-body italic">
                              “{entry.reason}”
                            </p>
                          )}
                          <JsonDiff
                            before={entry.before_state}
                            after={entry.after_state}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-outline-variant/10 flex items-center justify-between">
              <p className="text-xs text-on-surface-variant">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-full border border-outline-variant/20 text-sm font-label font-bold text-on-surface disabled:opacity-30 disabled:cursor-not-allowed hover:bg-surface-container active:scale-95 transition-all"
                >
                  ← Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 rounded-full border border-outline-variant/20 text-sm font-label font-bold text-on-surface disabled:opacity-30 disabled:cursor-not-allowed hover:bg-surface-container active:scale-95 transition-all"
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
