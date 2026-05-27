"use client";

import { useState, useEffect } from "react";
import { api } from "../lib/api";

import { showToast } from "@/lib/toast";
const METHOD_LABEL: Record<string, string> = {
  gcash: "GCash",
  maya: "Maya",
  bank_transfer: "Bank Transfer",
  cash: "Cash",
};

const METHOD_ICON: Record<string, string> = {
  gcash: "phone_android",
  maya: "credit_card",
  bank_transfer: "account_balance",
  cash: "payments",
};

const STATUS_STYLES: Record<string, { bg: string; text: string; icon: string }> = {
  pending:  { bg: "bg-secondary-container",  text: "text-on-secondary-container", icon: "schedule" },
  approved: { bg: "bg-tertiary-container",   text: "text-on-tertiary-container",  icon: "check_circle" },
  rejected: { bg: "bg-error/10",             text: "text-error",                  icon: "cancel" },
};

function deriveDestination(settings: any): string {
  if (!settings) return "";
  const m = settings.method ?? "gcash";
  if (m === "gcash" || m === "maya") return settings.mobileNumber ?? "";
  if (m === "bank_transfer") return settings.accountNumber ?? "";
  return "Cash on appointment";
}

export default function PayoutRequestCard({ available }: { available: number }) {
  const [state, setState] = useState<"idle" | "confirming" | "requested" | "error">("idle");
  const [payoutSettings, setPayoutSettings] = useState<any>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    api.get<any>("/settings")
      .then((data) => setPayoutSettings(data.payoutSettings ?? null))
      .catch((err) => setSettingsError((err as any)?.message ?? "Couldn't load payout settings."))
      .finally(() => setSettingsLoading(false));
    api.get<{ payouts: any[] }>("/payouts")
      .then(({ payouts }) => setHistory(payouts))
      .catch(e => { showToast((e as any)?.message || "Failed to load payout history"); console.error(e); });
  }, []);

  const method = payoutSettings?.method ?? "gcash";
  const methodLabel = METHOD_LABEL[method] ?? method;
  const methodIcon = METHOD_ICON[method] ?? "payments";
  const destination = deriveDestination(payoutSettings);

  async function handleConfirm() {
    if (!payoutSettings) {
      setErrorMsg("No payout method configured. Please set up your payout settings first.");
      setState("error");
      return;
    }
    try {
      const { payout } = await api.post<{ payout: any }>("/payouts/request", {
        amountCentavos: Math.round(available * 100),
        method,
        destination: destination || "N/A",
      });
      setHistory((prev) => [payout, ...prev]);
      setState("requested");
    } catch (err: any) {
      setErrorMsg((err as any)?.message ?? "Failed to submit payout request. Please try again.");
      setState("error");
    }
  }

  return (
    <div className="space-y-5">
      {/* Request card */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h3 className="font-headline font-bold text-lg text-on-surface tracking-tight">Payout</h3>
            <p className="text-sm text-on-surface-variant mt-0.5">Available earnings ready for withdrawal</p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-3xl font-headline font-extrabold text-primary">₱{available.toLocaleString()}</p>
            <p className="text-xs text-on-surface-variant mt-0.5 font-label">Available balance</p>
          </div>
        </div>

        {/* Payout method info */}
        <div className="bg-surface-container-low rounded-xl p-4 flex items-center gap-3 mb-5">
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-primary text-base">{methodIcon}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-label font-bold text-on-surface">{methodLabel}</p>
            <p className="text-xs text-on-surface-variant">
              {destination
                ? destination
                : settingsLoading ? "Loading…"
                : settingsError ? settingsError
                : payoutSettings ? "No destination set"
                : "Set up a payout method in Settings"}
            </p>
          </div>
          <p className="text-xs font-label font-bold text-on-surface-variant capitalize">{payoutSettings?.schedule ?? "weekly"}</p>
        </div>

        {state === "idle" && (
          <button
            onClick={() => setState("confirming")}
            disabled={available <= 0}
            className="w-full py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            Request Payout
          </button>
        )}

        {state === "confirming" && (
          <div className="space-y-3">
            <p className="text-sm font-label font-bold text-on-surface text-center">
              Send ₱{available.toLocaleString()} to {methodLabel} ({destination || "—"})?
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleConfirm}
                className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
              >
                Confirm
              </button>
              <button
                onClick={() => setState("idle")}
                className="flex-1 py-3 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {state === "requested" && (
          <div className="flex items-center gap-3 py-3 px-4 bg-tertiary-container rounded-full">
            <span className="material-symbols-outlined text-on-tertiary-container text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
            <p className="text-sm font-label font-bold text-on-tertiary-container">
              Payout requested — processing in 1–2 business days
            </p>
          </div>
        )}

        {state === "error" && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 py-3 px-4 bg-error/10 rounded-xl">
              <span className="material-symbols-outlined text-error text-base" style={{ fontVariationSettings: "'FILL' 1" }}>error</span>
              <p className="text-sm font-label font-bold text-error">{errorMsg}</p>
            </div>
            <button
              onClick={() => setState("idle")}
              className="w-full py-2.5 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
            >
              Try Again
            </button>
          </div>
        )}
      </div>

      {/* Payout history */}
      {history.length > 0 && (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
          <h3 className="font-headline font-bold text-base text-on-surface tracking-tight mb-4">Payout History</h3>
          <div className="divide-y divide-outline-variant/10">
            {history.map((p) => {
              const s = STATUS_STYLES[p.status] ?? STATUS_STYLES.pending;
              return (
                <div key={p.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="flex-1 min-w-0">
                    <p className="font-label font-bold text-sm text-on-surface">
                      ₱{(p.amountCentavos / 100).toLocaleString()}
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      {METHOD_LABEL[p.method] ?? p.method} · {p.destination}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      {new Date(p.requestedAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-label font-bold flex-shrink-0 ${s.bg} ${s.text}`}>
                    <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                    {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
