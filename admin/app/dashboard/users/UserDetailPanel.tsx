"use client";

import { useEffect } from "react";
import StatusBadge from "../components/StatusBadge";
type Props = {
  user: any | null;
  onClose: () => void;
  onToggle: (id: string) => void;
};

const PLAN_LABEL: Record<string, string> = { flexible: "Flexible Plan", annual: "Annual Plan" };

export default function UserDetailPanel({ user, onClose, onToggle }: Props) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const open = !!user;

  return (
    <>
      <div
        className={`fixed inset-0 bg-inverse-surface/30 z-40 transition-opacity duration-200 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-[480px] bg-surface-container-lowest border-l border-outline-variant/15 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-outline-variant/10 flex items-start justify-between flex-shrink-0">
          <div className="flex-1 min-w-0 pr-4">
            <p className="font-headline font-bold text-lg text-on-surface">{user?.name}</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-xs text-on-surface-variant">{user?.email}</span>
            </div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95 flex-shrink-0">
            <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* Status + Plan */}
          <section className="flex gap-3">
            {user && <StatusBadge status={user.status} />}
            {user?.plan && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-label font-bold bg-primary/10 text-primary">
                <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
                {PLAN_LABEL[user.plan]}
              </span>
            )}
            {!user?.plan && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-label font-bold bg-surface-container-high text-on-surface-variant">No Plan</span>
            )}
          </section>

          {/* Stats */}
          <section>
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Activity</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Bookings", value: String(user?.totalBookings ?? 0) },
                { label: "Total Spend", value: `₱${((user?.totalSpend ?? 0) / 1000).toFixed(1)}k` },
                { label: "Pets", value: String(user?.petCount ?? 0) },
              ].map((s) => (
                <div key={s.label} className="bg-surface-container-low rounded-xl p-4 text-center">
                  <p className="font-headline font-bold text-lg text-primary">{s.value}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Account info */}
          <section>
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Account</p>
            <div className="bg-surface-container-low rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <span className="material-symbols-outlined text-on-surface-variant text-base">schedule</span>
                <span className="text-on-surface-variant">Joined {user?.createdAt ? new Date(user.createdAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "—"}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="material-symbols-outlined text-on-surface-variant text-base">mail</span>
                <span className="text-on-surface-variant">{user?.email}</span>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        {user && (
          <div className="px-6 py-5 border-t border-outline-variant/10 flex-shrink-0">
            {user.status === "active" ? (
              <button
                onClick={() => { onToggle(user.id); onClose(); }}
                className="w-full py-3 rounded-full border border-error/30 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all"
              >
                Suspend Account
              </button>
            ) : (
              <button
                onClick={() => { onToggle(user.id); onClose(); }}
                className="w-full py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
              >
                Reinstate Account
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
