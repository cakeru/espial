"use client";

import { useState, useEffect } from "react";
import AdminHeader from "../components/AdminHeader";
import StatusBadge from "../components/StatusBadge";
import { api } from "../lib/api";

type Tab = "pending" | "approved" | "rejected" | "all";

const METHOD_ICON: Record<string, string> = {
  gcash: "phone_android",
  maya: "credit_card",
  bank_transfer: "account_balance",
  cash: "payments",
};

const METHOD_LABEL: Record<string, string> = {
  gcash: "GCash",
  maya: "Maya",
  bank_transfer: "Bank Transfer",
  cash: "Cash",
};

export default function PayoutsPage() {
  const [payouts, setPayouts] = useState<any[]>([]);
  const [tab, setTab] = useState<Tab>("pending");
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    api.get<{ payouts: any[] }>("/payouts").then(({ payouts: rows }) => setPayouts(rows)).catch(console.error);
  }, []);

  async function handleApprove(id: string) {
    await api.post(`/payouts/${id}/approve`).catch(console.error);
    setPayouts((prev) => prev.map((p) => p.id === id ? { ...p, status: "approved" } : p));
    setConfirming(null);
  }
  async function handleReject(id: string) {
    // Prompt the admin for a real reason so the provider knows why and can resubmit.
    const reason = window.prompt("Why are you rejecting this payout? (required, sent to provider)");
    if (reason == null) return; // admin cancelled
    const trimmed = reason.trim();
    if (!trimmed) {
      window.alert("A rejection reason is required.");
      return;
    }
    await api.post(`/payouts/${id}/reject`, { reason: trimmed }).catch(console.error);
    setPayouts((prev) => prev.map((p) => p.id === id ? { ...p, status: "rejected", rejectionReason: trimmed } : p));
    setConfirming(null);
  }

  const filtered = tab === "all" ? payouts : payouts.filter((p) => p.status === tab);
  const pendingTotal = payouts.filter((p) => p.status === "pending").reduce((s, p) => s + (p.amountCentavos ?? p.amount ?? 0) / 100, 0);
  const counts: Record<Tab, number> = {
    all: payouts.length,
    pending: payouts.filter((p) => p.status === "pending").length,
    approved: payouts.filter((p) => p.status === "approved").length,
    rejected: payouts.filter((p) => p.status === "rejected").length,
  };

  return (
    <>
      <AdminHeader title="Payouts" breadcrumb="Admin Portal" />

      <main className="px-8 py-8">

        {/* Header + pending total */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">Payout Requests</h2>
            <p className="text-sm text-on-surface-variant mt-1">Approve or reject provider withdrawal requests</p>
          </div>
          {pendingTotal > 0 && (
            <div className="text-right bg-surface-container-lowest border border-outline-variant/10 rounded-2xl px-6 py-4 editorial-shadow">
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Pending Total</p>
              <p className="text-3xl font-headline font-extrabold text-primary">₱{pendingTotal.toLocaleString()}</p>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-8">
          {(["pending", "approved", "rejected", "all"] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-full font-label font-bold text-sm transition-all active:scale-95 flex items-center gap-1.5 ${
                tab === t ? "bg-primary text-on-primary" : "bg-surface-container-lowest border border-outline-variant/20 text-on-surface-variant hover:border-primary/30"
              }`}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
              <span className={`text-xs ${tab === t ? "text-on-primary/70" : "text-on-surface-variant/60"}`}>{counts[t]}</span>
            </button>
          ))}
        </div>

        {/* Payout Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((payout) => {
            const isConfirming = confirming === payout.id;
            return (
              <div key={payout.id} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6 flex flex-col gap-4">
                {/* Provider + status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-headline font-bold text-base text-on-surface leading-tight">{payout.providerName}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">Requested {new Date(payout.requestedAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}</p>
                  </div>
                  <StatusBadge status={payout.status} />
                </div>

                {/* Amount */}
                <p className="text-3xl font-headline font-extrabold text-primary">₱{(payout.amountCentavos / 100).toLocaleString()}</p>

                {/* Method */}
                <div className="flex items-center gap-3 bg-surface-container-low rounded-xl p-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-primary text-sm">{METHOD_ICON[payout.method]}</span>
                  </div>
                  <div>
                    <p className="font-label font-bold text-sm text-on-surface">{METHOD_LABEL[payout.method]}</p>
                    <p className="text-xs text-on-surface-variant">{payout.destination}</p>
                  </div>
                </div>

                {/* Actions */}
                {payout.status === "pending" && (
                  isConfirming ? (
                    <div className="space-y-2">
                      <p className="text-xs font-label font-bold text-on-surface text-center">
                        Send ₱{(payout.amountCentavos / 100).toLocaleString()} to {METHOD_LABEL[payout.method]}?
                      </p>
                      <div className="flex gap-2">
                        <button onClick={() => handleApprove(payout.id)}
                          className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-xs active:scale-95 transition-all shadow-md shadow-primary/20">
                          Confirm
                        </button>
                        <button onClick={() => setConfirming(null)}
                          className="flex-1 py-2.5 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-xs hover:bg-surface-container active:scale-95 transition-all">
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button onClick={() => setConfirming(payout.id)}
                        className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-md shadow-primary/20">
                        Approve
                      </button>
                      <button onClick={() => handleReject(payout.id)}
                        className="flex-1 py-2.5 rounded-full border border-error/30 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all">
                        Reject
                      </button>
                    </div>
                  )
                )}
                {payout.status === "approved" && (
                  <div className="flex items-center gap-2 py-2.5 px-4 bg-tertiary-container rounded-full">
                    <span className="material-symbols-outlined text-on-tertiary-container text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                    <p className="text-xs font-label font-bold text-on-tertiary-container">Approved — processing</p>
                  </div>
                )}
                {payout.status === "rejected" && (
                  <div className="flex items-center gap-2 py-2.5 px-4 bg-error/10 rounded-full">
                    <span className="material-symbols-outlined text-error text-base" style={{ fontVariationSettings: "'FILL' 1" }}>cancel</span>
                    <p className="text-xs font-label font-bold text-error">Rejected</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </main>
    </>
  );
}
