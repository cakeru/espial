"use client";

import { useEffect } from "react";
import StatusBadge from "../components/StatusBadge";
type Action = "approve" | "suspend" | "reinstate" | "reject";

type Props = {
  provider: any | null;
  onClose: () => void;
  onAction: (id: string, action: Action) => void;
};

export default function ProviderDetailPanel({ provider, onClose, onAction }: Props) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const open = !!provider;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-inverse-surface/30 z-40 transition-opacity duration-200 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-[480px] bg-surface-container-lowest border-l border-outline-variant/15 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-outline-variant/10 flex items-start justify-between flex-shrink-0">
          <div className="flex-1 min-w-0 pr-4">
            <p className="font-headline font-bold text-lg text-on-surface leading-tight">{provider?.name}</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-xs font-label font-bold text-on-surface-variant">{provider?.type}</span>
              <span className="text-outline-variant">·</span>
              {provider && <StatusBadge status={provider.status} />}
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95 flex-shrink-0"
          >
            <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* Contact */}
          <section>
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Contact</p>
            <div className="bg-surface-container-low rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <span className="material-symbols-outlined text-on-surface-variant text-base">person</span>
                <span className="text-on-surface font-label font-bold">{provider?.ownerName ?? provider?.owner}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="material-symbols-outlined text-on-surface-variant text-base">mail</span>
                <span className="text-on-surface-variant">{provider?.email}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="material-symbols-outlined text-on-surface-variant text-base">call</span>
                <span className="text-on-surface-variant">{provider?.contact}</span>
              </div>
              <div className="flex items-start gap-3 text-sm">
                <span className="material-symbols-outlined text-on-surface-variant text-base mt-0.5">location_on</span>
                <span className="text-on-surface-variant leading-snug">{provider?.address}</span>
              </div>
            </div>
          </section>

          {/* Stats */}
          {provider && provider.status === "approved" && (
            <section>
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Performance</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: "calendar_month", label: "Total Bookings", value: (provider.totalBookings ?? 0).toLocaleString() },
                  { icon: "payments", label: "Total Revenue", value: `₱${((provider.totalRevenue ?? 0) / 1000).toFixed(0)}k` },
                  { icon: "star", label: "Rating", value: parseFloat(String(provider.rating ?? 0)).toFixed(1) },
                  { icon: "spa", label: "Services", value: String(provider.serviceCount ?? "—") },
                  { icon: "group", label: "Staff", value: String(provider.staffCount ?? "—") },
                  { icon: "schedule", label: "Joined", value: provider.joinedDate ?? new Date(provider.joinedAt ?? "").getFullYear() },
                ].map((stat) => (
                  <div key={stat.label} className="bg-surface-container-low rounded-xl p-4 flex items-center gap-3">
                    <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>{stat.icon}</span>
                    <div>
                      <p className="font-headline font-bold text-sm text-on-surface">{stat.value}</p>
                      <p className="text-xs text-on-surface-variant">{stat.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {provider && provider.status === "pending" && (
            <section>
              <div className="bg-secondary-container/50 rounded-xl p-5 flex items-start gap-3">
                <span className="material-symbols-outlined text-on-secondary-container text-xl mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>info</span>
                <div>
                  <p className="font-label font-bold text-sm text-on-surface mb-1">Application Pending</p>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    This provider applied on {provider.joinedDate}. Review their details and approve or reject their application.
                  </p>
                </div>
              </div>
            </section>
          )}

        </div>

        {/* Footer Actions */}
        {provider && (
          <div className="px-6 py-5 border-t border-outline-variant/10 flex-shrink-0 space-y-3">
            {provider.status === "pending" && (
              <div className="flex gap-3">
                <button
                  onClick={() => { onAction(provider.id, "approve"); onClose(); }}
                  className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
                >
                  Approve Provider
                </button>
                <button
                  onClick={() => { onAction(provider.id, "reject"); onClose(); }}
                  className="flex-1 py-3 rounded-full border border-error/30 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all"
                >
                  Reject
                </button>
              </div>
            )}
            {provider.status === "approved" && (
              <button
                onClick={() => { onAction(provider.id, "suspend"); onClose(); }}
                className="w-full py-3 rounded-full border border-error/30 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all"
              >
                Suspend Provider
              </button>
            )}
            {provider.status === "rejected" && (
              <div className="text-center text-xs text-on-surface-variant">
                This application was rejected.
              </div>
            )}
            {provider.status === "suspended" && (
              <button
                onClick={() => { onAction(provider.id, "reinstate"); onClose(); }}
                className="w-full py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
              >
                Reinstate Provider
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
