"use client";

import { useState, useEffect } from "react";
import AdminHeader from "./components/AdminHeader";
import KpiCard from "./components/KpiCard";
import CssBarChart from "./components/CssBarChart";
import StatusBadge from "./components/StatusBadge";
import { api } from "./lib/api";

function formatRevenue(v: number) {
  return `₱${(v / 1000).toFixed(0)}k`;
}

export default function OverviewPage() {
  const [providers, setProviders] = useState<{ id: string; name: string; type: string; ownerName: string; status: string }[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>({});
  const [revenueByMonth, setRevenueByMonth] = useState<any[]>([]);

  useEffect(() => {
    api.get<{ providers: any[] }>("/providers?status=pending").then(({ providers: rows }) => setProviders(rows)).catch(console.error);
    api.get<{ payouts: any[] }>("/payouts?status=pending").then(({ payouts: rows }) => setPayouts(rows)).catch(console.error);
    api.get<any>("/analytics").then((data) => {
      setAnalytics(data);
      setRevenueByMonth(data.revenueByMonth ?? []);
    }).catch(console.error);
  }, []);

  const pendingProviders = providers.filter((p) => p.status === "pending").slice(0, 3);
  const pendingPayouts = payouts.filter((p) => p.status === "pending").slice(0, 3);

  async function approveProvider(id: string) {
    await api.post(`/providers/${id}/approve`).catch(console.error);
    setProviders((prev) => prev.map((p) => p.id === id ? { ...p, status: "approved" } : p));
  }
  async function rejectProvider(id: string) {
    if (!window.confirm("Reject this provider's application?")) return;
    await api.post(`/providers/${id}/reject`).catch(console.error);
    setProviders((prev) => prev.map((p) => p.id === id ? { ...p, status: "rejected" } : p));
  }
  async function approvePayout(id: string) {
    await api.post(`/payouts/${id}/approve`).catch(console.error);
    setPayouts((prev) => prev.map((p) => p.id === id ? { ...p, status: "approved" } : p));
  }

  const stats = {
    totalProviders: analytics.totalProviders ?? 0,
    pendingApprovals: analytics.pendingProviders ?? providers.filter((p) => p.status === "pending").length,
    totalConsumers: analytics.totalConsumers ?? 0,
    bookingsToday: analytics.bookingsToday ?? 0,
    revenueThisMonth: analytics.totalRevenueCentavos ? analytics.totalRevenueCentavos / 100 : 0,
    pendingPayouts: payouts.filter((p) => p.status === "pending").length,
  };

  return (
    <>
      <AdminHeader title="Overview" breadcrumb="Admin Portal" />

      <main className="px-8 py-8 space-y-8">

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <KpiCard icon="store" label="Active Providers" value={String(stats.totalProviders)} size="compact" />
          <KpiCard icon="pending_actions" label="Pending Approvals" value={String(stats.pendingApprovals)} size="compact" deltaPositive={false} delta={stats.pendingApprovals > 0 ? "Needs review" : undefined} />
          <KpiCard icon="group" label="Total Consumers" value={String(stats.totalConsumers)} size="compact" />
          <KpiCard icon="calendar_today" label="Bookings Today" value={String(stats.bookingsToday)} size="compact" />
          <KpiCard icon="payments" label="Revenue This Month" value={`₱${(stats.revenueThisMonth / 1000).toFixed(0)}k`} size="compact" deltaPositive delta="↑ 8.5% vs last month" />
          <KpiCard icon="account_balance_wallet" label="Pending Payouts" value={String(stats.pendingPayouts)} size="compact" />
        </div>

        {/* Two-column: Provider Applications + Payout Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Provider Applications */}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-headline font-bold text-lg text-on-surface tracking-tight">Recent Applications</h3>
              <a href="/dashboard/providers" className="text-xs font-label font-bold text-primary uppercase tracking-widest hover:underline">
                View All →
              </a>
            </div>
            {pendingProviders.length === 0 ? (
              <div className="py-10 text-center text-on-surface-variant">
                <span className="material-symbols-outlined text-4xl opacity-30 block mb-2">check_circle</span>
                <p className="text-sm font-label font-bold">No pending applications</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingProviders.map((p) => (
                  <div key={p.id} className="flex items-center gap-4 p-4 bg-surface-container-low rounded-xl">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="font-headline font-bold text-primary text-sm">
                        {p.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-headline font-bold text-sm text-on-surface truncate">{p.name}</p>
                      <p className="text-xs text-on-surface-variant mt-0.5">{p.type} · {p.ownerName}</p>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <button
                        onClick={() => approveProvider(p.id)}
                        className="px-3 py-1.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-xs active:scale-95 transition-all"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => rejectProvider(p.id)}
                        className="px-3 py-1.5 rounded-full border border-error/30 text-error font-label font-bold text-xs hover:bg-error/5 active:scale-95 transition-all"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payout Queue */}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-headline font-bold text-lg text-on-surface tracking-tight">Payout Queue</h3>
              <a href="/dashboard/payouts" className="text-xs font-label font-bold text-primary uppercase tracking-widest hover:underline">
                View All →
              </a>
            </div>
            {pendingPayouts.length === 0 ? (
              <div className="py-10 text-center text-on-surface-variant">
                <span className="material-symbols-outlined text-4xl opacity-30 block mb-2">check_circle</span>
                <p className="text-sm font-label font-bold">No pending payouts</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingPayouts.map((p) => (
                  <div key={p.id} className="flex items-center gap-4 p-4 bg-surface-container-low rounded-xl">
                    <div className="flex-1 min-w-0">
                      <p className="font-headline font-bold text-sm text-on-surface truncate">{p.providerName}</p>
                      <p className="text-xs text-on-surface-variant mt-0.5 capitalize">{p.method.replace("_", " ")} · {p.destination}</p>
                    </div>
                    <p className="font-headline font-extrabold text-primary text-sm flex-shrink-0">
                      ₱{(p.amountCentavos / 100).toLocaleString()}
                    </p>
                    <button
                      onClick={() => approvePayout(p.id)}
                      className="px-3 py-1.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-xs active:scale-95 transition-all flex-shrink-0"
                    >
                      Approve
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Platform Booking Volume */}
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h3 className="font-headline font-bold text-lg text-on-surface tracking-tight">Platform Booking Volume</h3>
              <p className="text-sm text-on-surface-variant mt-0.5">
                {revenueByMonth.length > 0
                  ? `${revenueByMonth[0].month} – ${revenueByMonth[revenueByMonth.length - 1].month}`
                  : "No data yet"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-headline font-extrabold text-primary">
                {(analytics.revenueByMonth?.[analytics.revenueByMonth.length-1]?.bookings ?? 0).toLocaleString()}
              </p>
              <p className="text-xs font-label font-bold text-tertiary mt-0.5">bookings this month</p>
            </div>
          </div>
          <CssBarChart
            data={(analytics.revenueByMonth ?? []).map((d: any, i: number, arr: any[]) => ({ label: d.month, value: d.bookings, isCurrent: i === arr.length - 1 }))}
            height={180}
            color="primary"
          />
        </div>

      </main>
    </>
  );
}
