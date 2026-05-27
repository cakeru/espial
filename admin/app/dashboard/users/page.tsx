"use client";

import { useState, useEffect } from "react";
import AdminHeader from "../components/AdminHeader";
import StatusBadge from "../components/StatusBadge";
import UserDetailPanel from "./UserDetailPanel";
import { api } from "../lib/api";

type PlanFilter = "all" | "flexible" | "annual" | "none";
type ConsumerStatus = "active" | "inactive" | "suspended";
type StatusFilter = "all" | ConsumerStatus;

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("");
}

const PLAN_LABEL: Record<string, string> = { flexible: "Flexible", annual: "Annual" };
const PLAN_CHIP: Record<string, string> = {
  flexible: "bg-primary/10 text-primary",
  annual: "bg-tertiary-container text-on-tertiary-container",
};

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [planFilter, setPlanFilter] = useState<PlanFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQ, setSearchQ] = useState("");
  const [selected, setSelected] = useState<any | null>(null);

  useEffect(() => {
    api.get<{ consumers: any[] }>("/consumers").then(({ consumers }) => setUsers(consumers)).catch(console.error);
  }, []);

  async function handleToggle(id: string) {
    const user = users.find((u) => u.id === id);
    const action = user?.status === "active" ? "suspend" : "reinstate";
    await api.post(`/consumers/${id}/${action}`).catch(console.error);
    setUsers((prev) => prev.map((u) => u.id === id ? { ...u, status: u.status === "active" ? "suspended" : "active" } : u));
  }

  const filtered = users.filter((u) => {
    if (statusFilter !== "all" && u.status !== statusFilter) return false;
    if (planFilter === "none" && u.plan !== null) return false;
    if (planFilter !== "all" && planFilter !== "none" && u.plan !== planFilter) return false;
    if (searchQ && !u.name.toLowerCase().includes(searchQ.toLowerCase()) && !u.email.toLowerCase().includes(searchQ.toLowerCase())) return false;
    return true;
  });

  return (
    <>
      <AdminHeader title="Users" breadcrumb="Admin Portal" onSearch={setSearchQ} />

      <main className="px-8 py-8">

        {/* Page Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">All Consumers</h2>
            <p className="text-sm text-on-surface-variant mt-1">Manage Espial consumer accounts</p>
          </div>
        </div>

        {/* Summary chips */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant/10 rounded-full px-4 py-2">
            <span className="material-symbols-outlined text-on-surface-variant text-base" style={{ fontVariationSettings: "'FILL' 1" }}>group</span>
            <span className="font-label font-bold text-sm text-on-surface">{users.length} total</span>
          </div>
          <div className="flex items-center gap-2 bg-tertiary-container rounded-full px-4 py-2">
            <span className="w-2 h-2 rounded-full bg-tertiary" />
            <span className="font-label font-bold text-sm text-on-tertiary-container">{users.filter((u) => u.status === "active").length} active</span>
          </div>
          <div className="flex items-center gap-2 bg-error/10 rounded-full px-4 py-2">
            <span className="w-2 h-2 rounded-full bg-error" />
            <span className="font-label font-bold text-sm text-error">{users.filter((u) => u.status === "suspended").length} suspended</span>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4 mb-8">
          <div className="flex gap-2">
            {(["all", "active", "suspended"] as StatusFilter[]).map((f) => (
              <button key={f} onClick={() => setStatusFilter(f)}
                className={`px-4 py-2 rounded-full font-label font-bold text-sm transition-all active:scale-95 capitalize ${
                  statusFilter === f ? "bg-primary text-on-primary" : "bg-surface-container-lowest border border-outline-variant/20 text-on-surface-variant hover:border-primary/30"
                }`}
              >
                {f === "all" ? "All Status" : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {(["all", "flexible", "annual", "none"] as PlanFilter[]).map((f) => (
              <button key={f} onClick={() => setPlanFilter(f)}
                className={`px-4 py-2 rounded-full font-label font-bold text-sm transition-all active:scale-95 capitalize ${
                  planFilter === f ? "bg-primary text-on-primary" : "bg-surface-container-lowest border border-outline-variant/20 text-on-surface-variant hover:border-primary/30"
                }`}
              >
                {f === "all" ? "All Plans" : f === "none" ? "No Plan" : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* User Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((user) => (
            <div
              key={user.id}
              onClick={() => setSelected(user)}
              className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 flex flex-col gap-4 hover:-translate-y-0.5 transition-all duration-200 editorial-shadow cursor-pointer group"
            >
              {/* Avatar + Name */}
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="font-headline font-bold text-primary text-lg">{getInitials(user.name)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-headline font-bold text-sm text-on-surface group-hover:text-primary transition-colors truncate">{user.name}</p>
                  <p className="text-xs text-on-surface-variant truncate">{user.email}</p>
                </div>
                <StatusBadge status={user.status} />
              </div>

              {/* Plan */}
              <div className="flex items-center gap-2">
                {user.plan ? (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-label font-bold ${PLAN_CHIP[user.plan]}`}>
                    <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
                    {PLAN_LABEL[user.plan]}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-label font-bold bg-surface-container-high text-on-surface-variant">No Plan</span>
                )}
                <span className="text-xs text-on-surface-variant">Since {new Date(user.createdAt).toLocaleDateString("en-PH", { month: "short", year: "numeric" })}</span>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 border-t border-outline-variant/10 pt-4">
                <div className="text-center">
                  <p className="font-headline font-bold text-sm text-on-surface">{user.totalBookings ?? 0}</p>
                  <p className="text-xs text-on-surface-variant">Bookings</p>
                </div>
                <div className="text-center border-x border-outline-variant/10">
                  <p className="font-headline font-bold text-sm text-primary">₱{((user.totalSpend ?? 0) / 1000).toFixed(1)}k</p>
                  <p className="text-xs text-on-surface-variant">Spent</p>
                </div>
                <div className="text-center">
                  <p className="font-headline font-bold text-sm text-on-surface">{user.petCount ?? 0}</p>
                  <p className="text-xs text-on-surface-variant">Pets</p>
                </div>
              </div>
            </div>
          ))}
        </div>

      </main>

      <UserDetailPanel user={selected} onClose={() => setSelected(null)} onToggle={handleToggle} />
    </>
  );
}
