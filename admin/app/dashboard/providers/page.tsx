"use client";

import { useState, useEffect } from "react";
import AdminHeader from "../components/AdminHeader";
import StatusBadge from "../components/StatusBadge";
import ProviderDetailPanel from "./ProviderDetailPanel";
import { api } from "../lib/api";
type ProviderStatus = "approved" | "pending" | "suspended" | "rejected";

const STATUS_FILTERS: { value: ProviderStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "approved", label: "Approved" },
  { value: "pending", label: "Pending" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
];

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("");
}

export default function ProvidersPage() {
  const [providers, setProviders] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<ProviderStatus | "all">("all");
  const [searchQ, setSearchQ] = useState("");
  const [selected, setSelected] = useState<any | null>(null);

  useEffect(() => {
    api.get<{ providers: any[] }>("/providers").then(({ providers: rows }) => setProviders(rows)).catch(console.error);
  }, []);

  async function handleAction(id: string, action: "approve" | "suspend" | "reinstate" | "reject") {
    if (action === "suspend") {
      if (!window.confirm("Suspend this provider? They will lose access to the portal and won't accept new bookings.")) return;
    }
    if (action === "reject") {
      if (!window.confirm("Reject this provider's application? They will not be able to log in.")) return;
    }
    try {
      await api.post(`/providers/${id}/${action}`);
    } catch (err) {
      console.error(err);
      return;
    }
    const nextStatus =
      action === "approve" || action === "reinstate" ? "approved"
      : action === "reject" ? "rejected"
      : "suspended";
    setProviders((prev) => prev.map((p) => (p.id === id ? { ...p, status: nextStatus } : p)));
    if (selected?.id === id) setSelected((prev: any) => prev ? { ...prev, status: nextStatus } : prev);
  }

  const filtered = providers.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (searchQ && !p.name.toLowerCase().includes(searchQ.toLowerCase()) && !(p.ownerName ?? p.owner ?? "").toLowerCase().includes(searchQ.toLowerCase())) return false;
    return true;
  });

  const counts = {
    all: providers.length,
    approved: providers.filter((p) => p.status === "approved").length,
    pending: providers.filter((p) => p.status === "pending").length,
    suspended: providers.filter((p) => p.status === "suspended").length,
    rejected: providers.filter((p) => p.status === "rejected").length,
  };

  return (
    <>
      <AdminHeader title="Providers" breadcrumb="Admin Portal" onSearch={setSearchQ} />

      <main className="px-8 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">All Providers</h2>
            <p className="text-sm text-on-surface-variant mt-1">Manage salons, vets, and studios on the platform</p>
          </div>
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap gap-2 mb-8">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`px-4 py-2 rounded-full font-label font-bold text-sm transition-all active:scale-95 flex items-center gap-1.5 ${
                statusFilter === f.value
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container-lowest border border-outline-variant/20 text-on-surface-variant hover:border-primary/30"
              }`}
            >
              {f.label}
              <span className={`text-xs ${statusFilter === f.value ? "text-on-primary/70" : "text-on-surface-variant/60"}`}>
                {counts[f.value]}
              </span>
            </button>
          ))}
        </div>

        {/* Provider Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((provider) => (
            <div
              key={provider.id}
              onClick={() => setSelected(provider)}
              className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 flex flex-col gap-4 hover:-translate-y-0.5 transition-all duration-200 editorial-shadow cursor-pointer group relative"
            >
              {/* Status badge top-right */}
              <div className="absolute top-5 right-5">
                <StatusBadge status={provider.status} />
              </div>

              {/* Avatar + Name */}
              <div className="flex items-center gap-4 pr-24">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="font-headline font-bold text-primary text-xl">{getInitials(provider.name)}</span>
                </div>
                <div>
                  <p className="font-headline font-bold text-base text-on-surface group-hover:text-primary transition-colors leading-tight">{provider.name}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{provider.type} · {provider.ownerName ?? provider.owner ?? ''}</p>
                  <p className="text-xs text-on-surface-variant">Joined {provider.joinedDate ?? new Date(provider.joinedAt ?? '').getFullYear()}</p>
                </div>
              </div>

              {/* Stats row */}
              {provider.status === "approved" && (
                <div className="grid grid-cols-3 gap-2 border-t border-outline-variant/10 pt-4">
                  <div className="text-center">
                    <p className="font-headline font-bold text-sm text-on-surface">{provider.totalBookings ?? 0}</p>
                    <p className="text-xs text-on-surface-variant">Bookings</p>
                  </div>
                  <div className="text-center border-x border-outline-variant/10">
                    <p className="font-headline font-bold text-sm text-primary">₱{(((provider.totalRevenue ?? 0)) / 1000).toFixed(0)}k</p>
                    <p className="text-xs text-on-surface-variant">Revenue</p>
                  </div>
                  <div className="text-center">
                    <p className="font-headline font-bold text-sm text-on-surface">{parseFloat(String(provider.rating ?? 0)).toFixed(1)}</p>
                    <p className="text-xs text-on-surface-variant">Rating</p>
                  </div>
                </div>
              )}

              {/* Action button */}
              <div className="border-t border-outline-variant/10 pt-3 flex justify-end" onClick={(e) => e.stopPropagation()}>
                {provider.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAction(provider.id, "approve")}
                      className="px-3 py-1.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-xs active:scale-95 transition-all"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleAction(provider.id, "reject")}
                      className="px-3 py-1.5 rounded-full border border-error/30 text-error font-label font-bold text-xs hover:bg-error/5 active:scale-95 transition-all"
                    >
                      Reject
                    </button>
                  </div>
                )}
                {provider.status === "approved" && (
                  <button
                    onClick={() => handleAction(provider.id, "suspend")}
                    className="px-3 py-1.5 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-xs hover:border-error/30 hover:text-error active:scale-95 transition-all"
                  >
                    Suspend
                  </button>
                )}
                {provider.status === "suspended" && (
                  <button
                    onClick={() => handleAction(provider.id, "reinstate")}
                    className="px-3 py-1.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-xs active:scale-95 transition-all"
                  >
                    Reinstate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

      </main>

      <ProviderDetailPanel
        provider={selected}
        onClose={() => setSelected(null)}
        onAction={(id, action) => { handleAction(id, action); }}
      />
    </>
  );
}
