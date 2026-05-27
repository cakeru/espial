"use client";

import { useState, useMemo, useEffect } from "react";
import AdminHeader from "../components/AdminHeader";
import StatusBadge from "../components/StatusBadge";
import { api } from "../lib/api";

type StatusFilter = "all" | "pending" | "confirmed" | "completed" | "cancelled";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "confirmed", label: "Confirmed" },
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default function BookingsPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [providerFilter, setProviderFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");

  useEffect(() => {
    api.get<{ bookings: any[] }>("/bookings").then(({ bookings: rows }) => setBookings(rows)).catch(console.error);
  }, []);

  const approvedProviders = Array.from(new Map(bookings.map((b) => [b.providerId, { id: b.providerId, name: b.providerName }])).values());

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (providerFilter !== "all" && b.providerId !== providerFilter) return false;
      if (searchQ) {
        const q = searchQ.toLowerCase();
        if (!(b.ownerName ?? "").toLowerCase().includes(q) && !(b.petName ?? "").toLowerCase().includes(q) && !(b.refNumber ?? "").toLowerCase().includes(q) && !(b.providerName ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [bookings, statusFilter, providerFilter, searchQ]);

  return (
    <>
      <AdminHeader title="Bookings" breadcrumb="Admin Portal" onSearch={setSearchQ} />

      <main className="px-8 py-8">

        {/* Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">Platform Bookings</h2>
          <p className="text-sm text-on-surface-variant mt-1">Cross-provider booking feed</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-8">
          <div className="flex gap-2 flex-wrap">
            {STATUS_FILTERS.map((f) => (
              <button key={f.value} onClick={() => setStatusFilter(f.value)}
                className={`px-4 py-2 rounded-full font-label font-bold text-sm transition-all active:scale-95 ${
                  statusFilter === f.value ? "bg-primary text-on-primary" : "bg-surface-container-lowest border border-outline-variant/20 text-on-surface-variant hover:border-primary/30"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="bg-surface-container-lowest border border-outline-variant/20 rounded-full px-4 py-2 text-sm font-label font-bold text-on-surface focus:outline-none focus:border-primary transition-all"
          >
            <option value="all">All Providers</option>
            {approvedProviders.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        {/* Bookings List */}
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          {/* Table Header */}
          <div className="grid grid-cols-[1fr_1.2fr_1fr_1fr_auto_auto] gap-4 px-6 py-3 border-b border-outline-variant/10 bg-surface-container-low">
            {["Ref #", "Provider", "Owner · Pet", "Service", "Price", "Status"].map((h) => (
              <p key={h} className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">{h}</p>
            ))}
          </div>

          {/* Rows */}
          <div className="divide-y divide-outline-variant/10">
            {filtered.length === 0 ? (
              <div className="py-16 text-center text-on-surface-variant">
                <span className="material-symbols-outlined text-4xl opacity-30 block mb-2">search_off</span>
                <p className="text-sm font-label font-bold">No bookings match your filters</p>
              </div>
            ) : (
              filtered.map((booking) => (
                <div key={booking.id} className="grid grid-cols-[1fr_1.2fr_1fr_1fr_auto_auto] gap-4 px-6 py-4 items-center hover:bg-surface-container-low/50 transition-colors">
                  <div>
                    <p className="font-label font-bold text-xs text-primary">{booking.refNumber}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{booking.scheduledDate} · {booking.scheduledTime}</p>
                  </div>
                  <p className="text-sm font-label font-bold text-on-surface truncate">{booking.providerName}</p>
                  <div>
                    <p className="text-sm font-label font-bold text-on-surface">{booking.ownerName}</p>
                    <p className="text-xs text-on-surface-variant">{booking.petName}</p>
                  </div>
                  <p className="text-sm text-on-surface-variant truncate">{booking.serviceName}</p>
                  <p className="font-headline font-bold text-sm text-primary whitespace-nowrap">₱{(booking.priceCentavos / 100).toLocaleString()}</p>
                  <StatusBadge status={booking.status} />
                </div>
              ))
            )}
          </div>
        </div>

      </main>
    </>
  );
}
