"use client";

import { useState, useEffect } from "react";
import DashboardHeader from "../components/DashboardHeader";
import LocationPickerMap from "../components/LocationPickerMap";

import { showToast } from "@/lib/toast";
function getConsumerUrl(): string {
  if (process.env.NEXT_PUBLIC_CONSUMER_URL) return process.env.NEXT_PUBLIC_CONSUMER_URL;
  if (typeof window === "undefined") return "http://localhost:3000";
  const { protocol, hostname } = window.location;
  // Local dev: keep hostname, add consumer port
  if (hostname === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    return `${protocol}//${hostname}:3000`;
  }
  // Production: strip first subdomain (portal.espial.pet → espial.pet)
  const parts = hostname.split(".");
  const root = parts.length > 2 ? parts.slice(1).join(".") : hostname;
  return `${protocol}//${root}`;
}

const CONSUMER_URL = getConsumerUrl();
import { api, getStoredUser, setStoredUser } from "../lib/api";
import { PH_BANKS } from "../lib/constants";

type DayHours = { day: string; open: boolean; openTime: string; closeTime: string };
type ProviderInfo = { name: string; slug: string; email?: string; type: "Grooming" | "Boarding" | "Therapy" | "Training" | "Veterinary"; description: string; contact: string; address: string; amenities: string[] };
type PayoutInfo = { method: string; mobileNumber: string; accountName: string; accountNumber: string; bankCode: string; bankName?: string; schedule: string };
type PayoutMethod = "gcash" | "maya" | "bank_transfer" | "cash";
type PayoutSchedule = "weekly" | "monthly" | "on_request";

const NOTIFICATIONS = [
  {
    id: "new_booking",
    label: "New Booking Requests",
    description: "Notify when a customer submits a new appointment",
    defaultOn: true,
  },
  {
    id: "cancellations",
    label: "Booking Cancellations",
    description: "Alert when a customer cancels their appointment",
    defaultOn: true,
  },
  {
    id: "daily_digest",
    label: "Daily Schedule Digest",
    description: "Morning summary of today's appointments",
    defaultOn: true,
  },
  {
    id: "weekly_revenue",
    label: "Weekly Revenue Summary",
    description: "End-of-week earnings and booking report",
    defaultOn: false,
  },
  {
    id: "staff_reminders",
    label: "Staff Availability Reminders",
    description: "Alerts for staff schedule changes and absences",
    defaultOn: false,
  },
];

const DEFAULT_HOURS: DayHours[] = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((day) => ({
  day, open: day !== "Sun", openTime: "09:00", closeTime: "18:00",
}));

const DEFAULT_PROFILE: ProviderInfo = { name: "", slug: "", type: "Grooming", description: "", contact: "", address: "", amenities: [] };
const DEFAULT_PAYOUT: PayoutInfo = { method: "gcash", mobileNumber: "", accountName: "", accountNumber: "", bankCode: "", schedule: "weekly" };

function BlockedDatesSection() {
  const [blockedDates, setBlockedDates] = useState<{ id: string; date: string; reason: string | null }[]>([]);
  const [newDate, setNewDate] = useState("");
  const [newReason, setNewReason] = useState("");
  const [adding, setAdding] = useState(false);
  const [blockedError, setBlockedError] = useState("");

  useEffect(() => {
    api.get<{ blockedDates: any[] }>("/settings/blocked-dates")
      .then(({ blockedDates: rows }) => setBlockedDates(rows))
      .catch(e => { showToast((e as any)?.message || "Failed to load blocked dates"); console.error(e); });
  }, []);

  async function addDate() {
    if (!newDate) return;
    setAdding(true);
    try {
      const { blockedDate } = await api.post<{ blockedDate: any }>("/settings/blocked-dates", { date: newDate, reason: newReason || undefined });
      setBlockedDates((prev) => [...prev, blockedDate].sort((a, b) => a.date.localeCompare(b.date)));
      setNewDate(""); setNewReason("");
    } catch (e) { showToast((e as any)?.message || "Failed to add blocked date"); console.error(e); } finally { setAdding(false); }
  }

  async function removeDate(date: string) {
    // Optimistic remove, but track the original state so we can roll back on failure.
    const snapshot = blockedDates;
    setBlockedError("");
    setBlockedDates((prev) => prev.filter((d) => d.date !== date));
    try {
      await api.delete(`/settings/blocked-dates/${date}`);
    } catch (err: any) {
      setBlockedDates(snapshot);
      setBlockedError((err as any)?.message ?? `Couldn't remove ${date}. Please try again.`);
      setTimeout(() => setBlockedError(""), 5000);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-3 flex-wrap">
        <input
          type="date"
          value={newDate}
          min={new Date().toISOString().split("T")[0]}
          onChange={(e) => setNewDate(e.target.value)}
          className="bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-colors"
        />
        <input
          type="text"
          placeholder="Reason (optional)"
          value={newReason}
          onChange={(e) => setNewReason(e.target.value)}
          className="flex-1 bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-colors"
        />
        <button
          onClick={addDate}
          disabled={!newDate || adding}
          className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label font-bold text-sm active:scale-95 transition-all disabled:opacity-50"
        >
          Block Date
        </button>
      </div>
      {blockedError && (
        <div className="flex items-start gap-2 px-4 py-3 bg-error/8 border border-error/20 rounded-xl">
          <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">error</span>
          <p className="text-xs text-error leading-relaxed">{blockedError}</p>
        </div>
      )}
      {blockedDates.length === 0 ? (
        <p className="text-sm text-on-surface-variant italic">No dates blocked. Your shop is open on all scheduled days.</p>
      ) : (
        <div className="space-y-2">
          {blockedDates.map((d) => (
            <div key={d.date} className="flex items-center justify-between bg-surface-container-low rounded-xl px-4 py-3">
              <div>
                <span className="font-label font-bold text-sm text-on-surface">{d.date}</span>
                {d.reason && <span className="text-xs text-on-surface-variant ml-3">{d.reason}</span>}
              </div>
              <button
                onClick={() => removeDate(d.date)}
                className="w-8 h-8 rounded-full hover:bg-error/10 flex items-center justify-center transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-error text-base">delete</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<ProviderInfo>(DEFAULT_PROFILE);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [logoUploading, setLogoUploading] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryDeletingIndex, setGalleryDeletingIndex] = useState<number | null>(null);
  const [hours, setHours] = useState<DayHours[]>(DEFAULT_HOURS);
  const [notifications, setNotifications] = useState<Record<string, boolean>>(
    Object.fromEntries(NOTIFICATIONS.map((n) => [n.id, n.defaultOn]))
  );
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [slugTaken, setSlugTaken] = useState(false);
  const [copied, setCopied] = useState(false);
  const [payout, setPayout] = useState<PayoutInfo>(DEFAULT_PAYOUT);
  const [payoutSaved, setPayoutSaved] = useState(false);

  useEffect(() => {
    api.get<any>("/settings").then((s) => {
      if (s.profile?.lat) setLat(parseFloat(s.profile.lat));
      if (s.profile?.lng) setLng(parseFloat(s.profile.lng));
      if (s.profile?.imageUrl) setLogoUrl(s.profile.imageUrl);
      if (s.profile?.galleryImages?.length) setGalleryImages(s.profile.galleryImages);
      if (s.profile) setProfile({
        name: s.profile.name ?? "",
        slug: s.profile.slug ?? "",
        type: s.profile.type ?? "Grooming",
        description: s.profile.description ?? "",
        contact: s.profile.contact ?? "",
        address: s.profile.address ?? "",
        amenities: s.profile.amenities ?? [],
      });
      const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      if (s.hours?.length) setHours(s.hours.map((h: any) => ({
        day: DAY_NAMES[h.dayOfWeek] ?? h.day ?? "Mon",
        open: h.open ?? h.isOpen ?? true,
        openTime: h.openTime ?? "09:00",
        closeTime: h.closeTime ?? "18:00",
      })));
      const p = s.payoutSettings ?? s.payout;
      if (p) setPayout({
        method: p.method ?? p.payoutMethod ?? "gcash",
        mobileNumber: p.mobileNumber ?? "",
        accountName: p.accountName ?? "",
        accountNumber: p.accountNumber ?? "",
        bankCode: p.bankCode ?? "",
        schedule: p.schedule ?? p.payoutSchedule ?? "weekly",
      });
      if (s.notifications) setNotifications(s.notifications);
    }).catch(e => { showToast((e as any)?.message || "Failed to load blocked dates"); console.error(e); });
  }, []);

  async function uploadLogo(file: File) {
    setLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { imageUrl } = await api.upload<{ imageUrl: string }>("/settings/logo", fd);
      setLogoUrl(imageUrl);
    } catch (e) {
      showToast("Logo upload failed");
      showToast((e as any)?.message || "Failed to upload logo"); console.error("Logo upload failed", e);
    } finally {
      setLogoUploading(false);
    }
  }

  async function uploadGalleryImage(file: File) {
    setGalleryUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { galleryImages: updated } = await api.upload<{ galleryImages: string[] }>("/settings/gallery", fd);
      setGalleryImages(updated);
    } catch (e) {
      showToast("Gallery upload failed");
      showToast((e as any)?.message || "Failed to upload gallery"); console.error("Gallery upload failed", e);
    } finally {
      setGalleryUploading(false);
    }
  }

  async function removeGalleryImage(index: number) {
    setGalleryDeletingIndex(index);
    try {
      const { galleryImages: updated } = await api.patch<{ galleryImages: string[] }>("/settings/gallery/remove", { removeIndex: index });
      setGalleryImages(updated);
    } catch (e) {
      showToast("Gallery delete failed");
      showToast((e as any)?.message || "Failed to delete gallery image"); console.error("Gallery delete failed", e);
    } finally {
      setGalleryDeletingIndex(null);
    }
  }

  async function handleSave() {
    setSlugTaken(false);
    try {
      await api.patch("/settings/profile", {
        ...profile,
        ...(lat !== null && lng !== null ? { lat, lng } : {}),
      });
    } catch (err: any) {
      if ((err as any)?.message?.toLowerCase().includes("taken")) {
        setSlugTaken(true);
        return;
      }
      showToast((err as any)?.message || "Failed to save settings");
      showToast((err as any)?.message || "Failed to save settings"); console.error(err);
      return;
    }
    const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    await api.patch("/settings/hours", {
      hours: hours.map((h) => ({
        dayOfWeek: DAY_NAMES.indexOf(h.day),
        open: h.open,
        openTime: h.openTime,
        closeTime: h.closeTime,
      })),
    }).catch(e => { showToast((e as any)?.message || "Failed to save hours"); console.error(e); });
    await api.patch("/settings/notifications", notifications).catch(e => { showToast((e as any)?.message || "Failed to save notifications"); console.error(e); });
    const stored = getStoredUser<Record<string, unknown>>();
    if (stored) setStoredUser({ ...stored, providerName: profile.name });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  async function handlePayoutSave() {
    await api.patch("/settings/payout", {
      method: payout.method,
      mobileNumber: payout.mobileNumber,
      accountName: payout.accountName,
      accountNumber: payout.accountNumber,
      bankCode: payout.bankCode,
      schedule: payout.schedule,
    }).catch(e => { showToast((e as any)?.message || "Failed to save payout settings"); console.error(e); });
    setPayoutSaved(true);
    setTimeout(() => setPayoutSaved(false), 2500);
  }

  function toggleHours(idx: number) {
    setHours((prev) =>
      prev.map((h, i) => (i === idx ? { ...h, open: !h.open } : h))
    );
  }

  function updateHours(idx: number, field: "openTime" | "closeTime", value: string) {
    setHours((prev) =>
      prev.map((h, i) => (i === idx ? { ...h, [field]: value } : h))
    );
  }

  return (
    <>
      <DashboardHeader title="Settings" breadcrumb="Provider Portal" />

      <main className="px-8 py-8 max-w-3xl space-y-8">

        {/* Images */}
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-outline-variant/10">
            <h2 className="font-headline font-bold text-base text-on-surface tracking-tight">Images</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">Shop logo and gallery photos shown to customers</p>
          </div>
          <div className="px-6 py-5 space-y-6">

            {/* Logo */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-3">Shop Logo / Hero Image</label>
              <div className="flex items-center gap-5">
                <div className="w-24 h-24 rounded-xl overflow-hidden bg-surface-container flex-shrink-0 border border-outline-variant/20">
                  {logoUrl ? (
                    <img src={logoUrl} alt="Shop logo" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="material-symbols-outlined text-on-surface-variant text-3xl">store</span>
                    </div>
                  )}
                </div>
                <div>
                  <label className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-label font-bold text-sm cursor-pointer active:scale-95 transition-all ${logoUploading ? "bg-surface-container text-on-surface-variant" : "bg-gradient-to-r from-primary to-primary-dim text-on-primary shadow-lg shadow-primary/20"}`}>
                    {logoUploading ? (
                      <><span className="w-4 h-4 border-2 border-on-surface-variant/30 border-t-on-surface-variant rounded-full animate-spin" /> Uploading…</>
                    ) : (
                      <><span className="material-symbols-outlined text-base">upload</span> {logoUrl ? "Replace Logo" : "Upload Logo"}</>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={logoUploading}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = ""; }}
                    />
                  </label>
                  <p className="text-xs text-on-surface-variant mt-2">JPG, PNG or WebP · Max 5 MB · Recommended 800×800</p>
                </div>
              </div>
            </div>

            {/* Gallery */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-3">Experience Gallery</label>
              <div className="grid grid-cols-4 gap-3">
                {galleryImages.map((url, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-surface-container border border-outline-variant/20">
                    <img src={url} alt={`Gallery ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeGalleryImage(i)}
                      disabled={galleryDeletingIndex === i}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 hover:bg-error/80 text-white flex items-center justify-center transition-all active:scale-95 disabled:opacity-60"
                    >
                      {galleryDeletingIndex === i
                        ? <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        : <span className="material-symbols-outlined text-sm leading-none">close</span>
                      }
                    </button>
                  </div>
                ))}
                <label className={`aspect-square rounded-xl border-2 border-dashed border-outline-variant/40 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-primary hover:bg-primary/5 transition-all ${galleryUploading ? "opacity-50 pointer-events-none" : ""}`}>
                  {galleryUploading ? (
                    <span className="w-5 h-5 border-2 border-outline-variant/40 border-t-primary rounded-full animate-spin" />
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-on-surface-variant text-xl">add_photo_alternate</span>
                      <span className="text-xs font-label font-bold text-on-surface-variant">Add Photo</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={galleryUploading}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadGalleryImage(f); e.target.value = ""; }}
                  />
                </label>
              </div>
              <p className="text-xs text-on-surface-variant mt-2">Gallery shows on your shop page. Add up to 4+ photos for the full masonry layout.</p>
            </div>

          </div>
        </section>

        {/* Business Profile */}
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-outline-variant/10">
            <h2 className="font-headline font-bold text-base text-on-surface tracking-tight">
              Business Profile
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Your public-facing business information
            </p>
          </div>
          <div className="px-6 py-5 space-y-5">

            {/* Name */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Business Name
              </label>
              <input
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
              />
            </div>

            {/* Shop URL */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Shop URL
              </label>
              {/* Read-only current URL display */}
              <div className="flex items-center gap-2 bg-surface-container rounded-xl px-4 py-3 mb-3 border border-outline-variant/20">
                <span className="material-symbols-outlined text-on-surface-variant text-base flex-shrink-0">link</span>
                 <span className="text-sm font-body text-on-surface-variant flex-1 truncate">
                   {CONSUMER_URL.replace(/^https?:\/\//, "")}/shop-details/<span className="text-on-surface font-bold">{profile.slug || "—"}</span>
                 </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!profile.slug) return;
                    navigator.clipboard.writeText(`${CONSUMER_URL}/shop-details/${profile.slug}`);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-container-high transition-all active:scale-95 flex-shrink-0"
                  title="Copy shop URL"
                >
                  <span className="material-symbols-outlined text-on-surface-variant text-base">
                    {copied ? "check" : "content_copy"}
                  </span>
                </button>
                <a
                  href={`${CONSUMER_URL}/shop-details/${profile.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-container-high transition-all active:scale-95 flex-shrink-0"
                  title="Open shop page"
                >
                  <span className="material-symbols-outlined text-on-surface-variant text-base">open_in_new</span>
                </a>
              </div>
              {/* Editable slug */}
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Custom URL Slug
              </label>
              <input
                value={profile.slug}
                onChange={(e) => {
                  const slugified = e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
                  setSlugTaken(false);
                  setProfile((p) => ({ ...p, slug: slugified }));
                }}
                placeholder="my-pet-shop"
                className={`w-full bg-surface-container-low border rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:ring-2 transition-all ${
                  slugTaken
                    ? "border-error focus:border-error focus:ring-error/15"
                    : "border-outline-variant/30 focus:border-primary focus:ring-primary/15"
                }`}
              />
              {slugTaken && (
                <p className="text-xs font-label font-bold text-error mt-1.5 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">error</span>
                  This shop URL is already taken
                </p>
              )}
              {profile.slug && !slugTaken && (
                <p className="text-xs text-on-surface-variant mt-1.5">
                  Preview: {CONSUMER_URL.replace(/^https?:\/\//, "")}/shop-details/<span className="font-bold text-on-surface">{profile.slug}</span>
                </p>
              )}
            </div>

            {/* Provider Type */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Provider Type
              </label>
              <div className="flex gap-2">
                {(["Grooming", "Boarding", "Therapy", "Training", "Veterinary"] as ProviderInfo["type"][]).map(
                  (type) => (
                    <button
                      key={type}
                      onClick={() =>
                        setProfile((p) => ({ ...p, type }))
                      }
                      className={`flex-1 py-2.5 rounded-xl font-label font-bold text-sm transition-all active:scale-95 ${
                        profile.type === type
                          ? "bg-primary text-on-primary shadow shadow-primary/20"
                          : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                      }`}
                    >
                      {type}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Contact + Email */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                  Contact Number
                </label>
                <input
                  value={profile.contact}
                  onChange={(e) => setProfile((p) => ({ ...p, contact: e.target.value }))}
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                />
              </div>
              <div>
                <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                />
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Address
              </label>
              <textarea
                value={profile.address}
                onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                rows={2}
                className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all resize-none"
              />
            </div>

            {/* Amenities */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Sanctuary Perks
              </label>
              <div className="flex flex-wrap gap-2">
                {([
                   { key: "Organic Treats", label: "Organic Treats Included" },
                   { key: "Live Camera", label: "24/7 Live Camera Access" },
                   { key: "Luxury Suite", label: "Luxury Suite Upgrades" },
                   { key: "Free Parking", label: "Free Parking" },
                   { key: "Air-Conditioned", label: "Air-Conditioned Facility" },
                   { key: "Pet Waiting Area", label: "Pet Waiting Area" },
                   { key: "Walk-in Available", label: "Walk-in Available" },
                   { key: "Home Service", label: "Home Service Available" },
                   { key: "Senior Pet Care", label: "Senior Pet Care" },
                 ] as { key: string; label: string }[]).map(({ key, label }) => {
                  const active = profile.amenities.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProfile((p) => ({
                        ...p,
                        amenities: active
                          ? p.amenities.filter((a) => a !== key)
                          : [...p.amenities, key],
                      }))}
                      className={`px-4 py-2 rounded-xl font-label font-bold text-sm transition-all active:scale-95 ${
                        active
                          ? "bg-primary text-on-primary shadow shadow-primary/20"
                          : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-on-surface-variant mt-2">Customers can filter search results by these perks</p>
            </div>

            {/* Shop Location */}
            <div className="space-y-2">
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block">
                Shop Location
              </label>
              <p className="text-xs text-on-surface-variant">
                Click the map to pin your exact location. Drag the marker to adjust.
              </p>
              {lat !== null && lng !== null && (
                <p className="text-xs font-mono text-primary">
                  {lat.toFixed(6)}, {lng.toFixed(6)}
                </p>
              )}
              <div className="rounded-xl overflow-hidden border border-outline-variant/20" style={{ height: 300 }}>
                <LocationPickerMap lat={lat} lng={lng} onChange={(la, lo) => { setLat(la); setLng(lo); }} />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Description
              </label>
              <textarea
                value={profile.description}
                onChange={(e) => setProfile((p) => ({ ...p, description: e.target.value }))}
                rows={4}
                className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all resize-none"
              />
            </div>

            {/* Save */}
            <div className="flex justify-end">
              <button
                onClick={handleSave}
                className={`px-6 py-2.5 rounded-full font-label font-bold text-sm active:scale-95 transition-all ${
                  saved
                    ? "bg-tertiary-container text-on-tertiary-container"
                    : "bg-gradient-to-r from-primary to-primary-dim text-on-primary shadow-lg shadow-primary/20"
                }`}
              >
                {saved ? "✓ Saved" : "Save Changes"}
              </button>
            </div>
          </div>
        </section>

        {/* Operating Hours */}
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-outline-variant/10">
            <h2 className="font-headline font-bold text-base text-on-surface tracking-tight">
              Operating Hours
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Set your weekly schedule and opening times
            </p>
          </div>
          <div className="divide-y divide-outline-variant/10">
            {hours.map((day, idx) => (
              <div
                key={day.day}
                className="flex items-center gap-4 px-6 py-4"
              >
                {/* Day Label */}
                <p
                  className={`w-24 font-label font-bold text-sm flex-shrink-0 ${
                    day.open ? "text-on-surface" : "text-on-surface-variant line-through"
                  }`}
                >
                  {day.day}
                </p>

                {/* Open/Closed Toggle */}
                <button
                  onClick={() => toggleHours(idx)}
                  className={`relative w-10 h-6 rounded-full transition-all flex-shrink-0 active:scale-95 ${
                    day.open ? "bg-primary" : "bg-surface-container-highest"
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${
                      day.open ? "left-5" : "left-1"
                    }`}
                  />
                </button>

                {/* Time Inputs or Closed Label */}
                {day.open ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="time"
                      value={day.openTime}
                      onChange={(e) => updateHours(idx, "openTime", e.target.value)}
                      className="bg-surface-container-low border border-outline-variant/30 rounded-lg px-3 py-1.5 text-sm font-body w-28 text-center focus:outline-none focus:border-primary transition-all"
                    />
                    <span className="text-xs text-on-surface-variant font-label">
                      to
                    </span>
                    <input
                      type="time"
                      value={day.closeTime}
                      onChange={(e) => updateHours(idx, "closeTime", e.target.value)}
                      className="bg-surface-container-low border border-outline-variant/30 rounded-lg px-3 py-1.5 text-sm font-body w-28 text-center focus:outline-none focus:border-primary transition-all"
                    />
                  </div>
                ) : (
                  <p className="text-sm font-label font-bold text-on-surface-variant flex-1">
                    Closed
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Notification Preferences */}
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-outline-variant/10">
            <h2 className="font-headline font-bold text-base text-on-surface tracking-tight">
              Notifications
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Choose which alerts you receive
            </p>
          </div>
          <div className="divide-y divide-outline-variant/10">
            {NOTIFICATIONS.map((notif) => (
              <div
                key={notif.id}
                className="flex items-center justify-between gap-4 px-6 py-4"
              >
                <div>
                  <p className="font-label font-bold text-sm text-on-surface">
                    {notif.label}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {notif.description}
                  </p>
                </div>
                <button
                  onClick={() =>
                    setNotifications((prev) => ({
                      ...prev,
                      [notif.id]: !prev[notif.id],
                    }))
                  }
                  className={`relative w-10 h-6 rounded-full transition-all flex-shrink-0 active:scale-95 ${
                    notifications[notif.id]
                      ? "bg-primary"
                      : "bg-surface-container-highest"
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${
                      notifications[notif.id] ? "left-5" : "left-1"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Payout & Payments */}
        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
          <div className="px-6 py-5 border-b border-outline-variant/10">
            <h2 className="font-headline font-bold text-base text-on-surface tracking-tight">
              Payout &amp; Payments
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              How you receive your earnings from Espial
            </p>
          </div>
          <div className="px-6 py-5 space-y-5">

            {/* Payout Method */}
            <div>
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Payout Method
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(["gcash", "maya", "bank_transfer", "cash"] as PayoutMethod[]).map((method) => {
                  const labels: Record<PayoutMethod, string> = {
                    gcash: "GCash",
                    maya: "Maya",
                    bank_transfer: "Bank Transfer",
                    cash: "Cash",
                  };
                  return (
                    <button
                      key={method}
                      onClick={() => setPayout((p) => ({ ...p, method }))}
                      className={`py-2.5 rounded-xl font-label font-bold text-sm transition-all active:scale-95 ${
                        payout.method === method
                          ? "bg-primary text-on-primary shadow shadow-primary/20"
                          : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                      }`}
                    >
                      {labels[method]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conditional Detail Fields */}
            {(payout.method === "gcash" || payout.method === "maya") && (
              <div className="pt-4 border-t border-outline-variant/10">
                <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={payout.mobileNumber ?? ""}
                  onChange={(e) => setPayout((p) => ({ ...p, mobileNumber: e.target.value }))}
                  placeholder="e.g. 0917 123 4567"
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                />
              </div>
            )}

            {payout.method === "bank_transfer" && (
              <div className="pt-4 border-t border-outline-variant/10 space-y-4">
                <div>
                  <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                    Bank Name
                  </label>
                  <select
                    value={payout.bankName ?? ""}
                    onChange={(e) => setPayout((p) => ({ ...p, bankName: e.target.value }))}
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                  >
                    <option value="">Select a bank…</option>
                    {PH_BANKS.map((bank) => (
                      <option key={bank} value={bank}>{bank}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                      Account Number
                    </label>
                    <input
                      type="text"
                      value={payout.accountNumber ?? ""}
                      onChange={(e) => setPayout((p) => ({ ...p, accountNumber: e.target.value }))}
                      placeholder="e.g. 1234567890"
                      className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                      Account Name
                    </label>
                    <input
                      type="text"
                      value={payout.accountName ?? ""}
                      onChange={(e) => setPayout((p) => ({ ...p, accountName: e.target.value }))}
                      placeholder="e.g. Maria Santos"
                      className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
                    />
                  </div>
                </div>
              </div>
            )}

            {payout.method === "cash" && (
              <div className="pt-4 border-t border-outline-variant/10">
                <div className="flex items-start gap-3 bg-surface-container rounded-xl px-4 py-3">
                  <span className="material-symbols-outlined text-on-surface-variant text-base mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>
                    info
                  </span>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Payments are collected manually at the time of appointment. No additional payout details required.
                  </p>
                </div>
              </div>
            )}

            {/* Payout Schedule */}
            <div className="pt-4 border-t border-outline-variant/10">
              <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                Payout Schedule
              </label>
              <div className="flex gap-2">
                {([
                  { value: "weekly", label: "Weekly", sub: "Every Friday" },
                  { value: "bimonthly", label: "Twice Monthly", sub: "1st & 15th" },
                  { value: "monthly", label: "Monthly", sub: "End of month" },
                ] as { value: PayoutSchedule; label: string; sub: string }[]).map(({ value, label, sub }) => (
                  <button
                    key={value}
                    onClick={() => setPayout((p) => ({ ...p, schedule: value }))}
                    className={`flex-1 py-2.5 px-3 rounded-xl font-label font-bold text-sm transition-all active:scale-95 flex flex-col items-center gap-0.5 ${
                      payout.schedule === value
                        ? "bg-primary text-on-primary shadow shadow-primary/20"
                        : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                    }`}
                  >
                    {label}
                    <span className={`text-[10px] font-normal ${payout.schedule === value ? "text-on-primary/70" : "text-on-surface-variant/70"}`}>
                      {sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Save */}
            <div className="flex justify-end">
              <button
                onClick={handlePayoutSave}
                className={`px-6 py-2.5 rounded-full font-label font-bold text-sm active:scale-95 transition-all ${
                  payoutSaved
                    ? "bg-tertiary-container text-on-tertiary-container"
                    : "bg-gradient-to-r from-primary to-primary-dim text-on-primary shadow-lg shadow-primary/20"
                }`}
              >
                {payoutSaved ? "✓ Saved" : "Save Payout Settings"}
              </button>
            </div>
          </div>
        </section>

        {/* Blocked Dates */}
        <section className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl p-8 space-y-6">
          <div>
            <h2 className="text-xl font-headline font-bold text-on-surface mb-1">Blocked Dates</h2>
            <p className="text-sm text-on-surface-variant">Mark days your shop is closed (holidays, emergencies). Customers won't be able to book on these dates.</p>
          </div>
          <BlockedDatesSection />
        </section>

      </main>
    </>
  );
}
