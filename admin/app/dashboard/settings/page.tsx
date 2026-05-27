"use client";

import { useState, useEffect } from "react";
import AdminHeader from "../components/AdminHeader";
import { api } from "../lib/api";

export default function SettingsPage() {
  const [commission, setCommission] = useState("12");
  const [flexibleFee, setFlexibleFee] = useState("0");
  const [annualPrice, setAnnualPrice] = useState("2400");
  const [annualDiscount, setAnnualDiscount] = useState("10");
  const [supportEmail, setSupportEmail] = useState("support@espial.pet");
  const [maintenance, setMaintenance] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // The endpoint returns { settings: {...} }; unwrap before reading.
    api.get<{ settings: any }>("/settings").then(({ settings: s }) => {
      if (!s) return;
      if (s.commissionRateBps != null) setCommission(String(s.commissionRateBps / 100));
      if (s.flexibleFeeCentavos != null) setFlexibleFee(String(s.flexibleFeeCentavos / 100));
      if (s.annualPriceCentavos != null) setAnnualPrice(String(s.annualPriceCentavos / 100));
      if (s.annualDiscountBps != null) setAnnualDiscount(String(s.annualDiscountBps / 100));
      if (s.maintenanceMode != null) setMaintenance(s.maintenanceMode);
      if (s.supportEmail) setSupportEmail(s.supportEmail);
    }).catch(console.error);
  }, []);

  async function handleSave() {
    setSaveError("");
    setSaving(true);
    try {
      await api.put("/settings", {
        commissionRateBps: Math.round(parseFloat(commission) * 100),
        flexibleFeeCentavos: Math.round(parseFloat(flexibleFee || "0") * 100),
        annualPriceCentavos: Math.round(parseFloat(annualPrice) * 100),
        annualDiscountBps: Math.round(parseFloat(annualDiscount || "0") * 100),
        maintenanceMode: maintenance,
        supportEmail: supportEmail.trim(),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err: any) {
      setSaveError(err?.message ?? "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AdminHeader title="Settings" breadcrumb="Admin Portal" />

      <main className="px-4 sm:px-6 lg:px-8 py-8 max-w-2xl space-y-8">

        {/* Platform Config */}
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-outline-variant/10">
            <h2 className="font-headline font-bold text-base text-on-surface tracking-tight">Platform Configuration</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">Core financial and operational settings</p>
          </div>
          <div className="px-6 py-5 space-y-5">

            {/* Commission Rate */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Platform Commission Rate
              </label>
              <div className="relative w-40">
                <input
                  type="number"
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                  min="0"
                  max="100"
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 pr-10 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-label font-bold text-on-surface-variant">%</span>
              </div>
              <p className="text-xs text-on-surface-variant mt-1.5">Applied to all provider payouts</p>
            </div>

            {/* Subscription Pricing */}
            <div className="pt-4 border-t border-outline-variant/10">
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-4">
                Subscription Pricing
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-label font-bold text-on-surface-variant block mb-2">Flexible — Per Visit Fee</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-label font-bold text-on-surface-variant">₱</span>
                    <input
                      type="number"
                      value={flexibleFee}
                      onChange={(e) => setFlexibleFee(e.target.value)}
                      className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl pl-8 pr-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                    />
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1.5">₱0 = free tier</p>
                </div>
                <div>
                  <label className="text-xs font-label font-bold text-on-surface-variant block mb-2">Annual Plan Price</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-label font-bold text-on-surface-variant">₱</span>
                    <input
                      type="number"
                      value={annualPrice}
                      onChange={(e) => setAnnualPrice(e.target.value)}
                      className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl pl-8 pr-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                    />
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1.5">Per year</p>
                </div>
              </div>
              <div className="pt-4">
                <label className="text-xs font-label font-bold text-on-surface-variant block mb-2">Annual Member Discount</label>
                <div className="relative w-40">
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={annualDiscount}
                    onChange={(e) => setAnnualDiscount(e.target.value)}
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 pr-10 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-label font-bold text-on-surface-variant">%</span>
                </div>
                <p className="text-xs text-on-surface-variant mt-1.5">Applied to every booking made by annual-plan members</p>
              </div>
            </div>

            {/* Support Email */}
            <div className="pt-4 border-t border-outline-variant/10">
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">Support Email</label>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
              />
            </div>

            {/* Save */}
            <div className="pt-2 space-y-3">
              {saveError && (
                <div className="flex items-start gap-2 px-4 py-3 bg-error/8 border border-error/20 rounded-xl">
                  <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">error</span>
                  <p className="text-xs text-error leading-relaxed">{saveError}</p>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className={`px-6 py-2.5 rounded-full font-label font-bold text-sm active:scale-95 transition-all disabled:opacity-60 ${
                    saved ? "bg-tertiary-container text-on-tertiary-container" : "bg-gradient-to-r from-primary to-primary-dim text-on-primary shadow-lg shadow-primary/20"
                  }`}
                >
                  {saving ? "Saving…" : saved ? "✓ Saved" : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Maintenance Mode */}
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-outline-variant/10">
            <h2 className="font-headline font-bold text-base text-on-surface tracking-tight">Maintenance Mode</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">Take the platform offline for scheduled maintenance</p>
          </div>
          <div className="px-6 py-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-label font-bold text-sm text-on-surface">Enable Maintenance Mode</p>
                <p className="text-xs text-on-surface-variant mt-0.5">All consumer and provider access will be suspended</p>
              </div>
              <button
                onClick={() => setMaintenance((v) => !v)}
                className={`relative w-12 h-7 rounded-full transition-all flex-shrink-0 active:scale-95 ${maintenance ? "bg-error" : "bg-surface-container-highest"}`}
              >
                <span className={`absolute top-1.5 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${maintenance ? "left-6" : "left-1.5"}`} />
              </button>
            </div>
            {maintenance && (
              <div className="flex items-start gap-3 bg-error/10 rounded-xl px-4 py-3">
                <span className="material-symbols-outlined text-error text-xl mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
                <div>
                  <p className="font-label font-bold text-sm text-error">Maintenance mode is ON</p>
                  <p className="text-xs text-error/80 mt-0.5 leading-relaxed">
                    Consumers and providers cannot access Espial. Only admins can log in. Disable this when maintenance is complete.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

      </main>
    </>
  );
}
