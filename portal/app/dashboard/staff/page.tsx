"use client";

import { useState, useEffect } from "react";
import DashboardHeader from "../components/DashboardHeader";
import StatusBadge from "../components/StatusBadge";
import AddStaffModal from "../components/AddStaffModal";
import EditStaffModal from "../components/EditStaffModal";
import { api } from "../lib/api";

import { showToast } from "@/lib/toast";
type AvailabilityStatus = "available" | "on_break" | "off_today";

const STATUS_OPTIONS: { value: AvailabilityStatus; label: string; dot: string; chip: string }[] = [
  { value: "available", label: "Available", dot: "bg-tertiary", chip: "bg-tertiary-container text-on-tertiary-container" },
  { value: "on_break", label: "On Break", dot: "bg-secondary", chip: "bg-secondary-container text-on-secondary-container" },
  { value: "off_today", label: "Off Today", dot: "bg-outline-variant", chip: "bg-surface-container-highest text-on-surface-variant" },
];

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("");
}

type StaffMember = { id: string; name: string; role: string; joinedDate: string | number; specializations: string[]; bookingsToday: number; status: AvailabilityStatus; avatarUrl?: string | null };

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function StaffHoursModal({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const [hours, setHours] = useState(
    DAY_NAMES.map((_, i) => ({ dayOfWeek: i, open: i < 5, openTime: "09:00", closeTime: "18:00" }))
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    api.get<{ hours: any[] }>(`/staff/${member.id}/hours`).then(({ hours: rows }) => {
      if (rows.length) {
        setHours(DAY_NAMES.map((_, i) => {
          const r = rows.find((h) => h.dayOfWeek === i);
          return r ? { dayOfWeek: i, open: r.open, openTime: r.openTime, closeTime: r.closeTime }
                   : { dayOfWeek: i, open: i < 5, openTime: "09:00", closeTime: "18:00" };
        }));
      }
    }).catch(e => { showToast((e as any)?.message || "Failed to load staff hours"); console.error(e); });
  }, [member.id]);

  async function save() {
    setSaving(true);
    setSaveError("");
    try {
      await api.put(`/staff/${member.id}/hours`, { hours });
      setSaved(true);
      setTimeout(() => { setSaved(false); onClose(); }, 1000);
    } catch (err: any) {
      setSaveError((err as any)?.message ?? "Couldn't save schedule. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 w-full max-w-md space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline font-bold text-on-surface">Schedule — {member.name}</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">Set working days and hours</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all">
            <span className="material-symbols-outlined text-on-surface-variant text-base">close</span>
          </button>
        </div>
        <div className="space-y-2">
          {hours.map((h, i) => (
            <div key={i} className="flex items-center gap-3">
              <button
                onClick={() => setHours((prev) => prev.map((d, j) => j === i ? { ...d, open: !d.open } : d))}
                className={`w-10 flex-shrink-0 py-1 rounded-lg text-xs font-label font-bold transition-all ${h.open ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"}`}
              >
                {DAY_NAMES[i]}
              </button>
              {h.open ? (
                <>
                  <input type="time" value={h.openTime} onChange={(e) => setHours((prev) => prev.map((d, j) => j === i ? { ...d, openTime: e.target.value } : d))}
                    className="flex-1 bg-surface-container-low border border-outline-variant/30 rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-primary" />
                  <span className="text-xs text-on-surface-variant">to</span>
                  <input type="time" value={h.closeTime} onChange={(e) => setHours((prev) => prev.map((d, j) => j === i ? { ...d, closeTime: e.target.value } : d))}
                    className="flex-1 bg-surface-container-low border border-outline-variant/30 rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-primary" />
                </>
              ) : (
                <span className="text-xs text-on-surface-variant italic">Day off</span>
              )}
            </div>
          ))}
        </div>
        {saveError && (
          <div className="flex items-start gap-2 px-3 py-2 bg-error/8 border border-error/20 rounded-xl">
            <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">error</span>
            <p className="text-xs text-error leading-relaxed">{saveError}</p>
          </div>
        )}
        <button onClick={save} disabled={saving}
          className="w-full py-3 rounded-full bg-primary text-on-primary font-label font-bold text-sm active:scale-95 transition-all disabled:opacity-50">
          {saved ? "✓ Saved" : saving ? "Saving…" : "Save Schedule"}
        </button>
      </div>
    </div>
  );
}

export default function StaffPage() {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [hoursForMember, setHoursForMember] = useState<StaffMember | null>(null);

  useEffect(() => {
    api.get<{ staff: any[] }>("/staff").then(({ staff }) => {
      setStaffList(staff.map((m: any) => ({
        ...m,
        joinedDate: new Date(m.createdAt).getFullYear(),
        specializations: m.specializations ?? [],
        bookingsToday: m.bookingsToday ?? 0,
        status: m.status ?? "available",
        avatarUrl: m.avatarUrl ?? null,
      })));
    }).catch(e => { showToast((e as any)?.message || "Failed to load staff"); console.error(e); });
  }, []);

  function handleAdd(newMember: any) {
    setStaffList((prev) => [...prev, { ...newMember, avatarUrl: newMember.avatarUrl ?? null }]);
  }

  function handleEdit(updated: StaffMember) {
    setStaffList((prev) => prev.map((m) => m.id === updated.id ? { ...m, ...updated } : m));
  }

  async function handleStatusChange(id: string, status: AvailabilityStatus) {
    await api.patch(`/staff/${id}`, { status }).catch(e => { showToast((e as any)?.message || "Failed to load staff"); console.error(e); });
    setStaffList((prev) => prev.map((m) => m.id === id ? { ...m, status } : m));
  }

  async function handleDelete(id: string) {
    await api.delete(`/staff/${id}`).catch(e => { showToast((e as any)?.message || "Failed to load staff"); console.error(e); });
    setStaffList((prev) => prev.filter((m) => m.id !== id));
    setDeletingId(null);
  }

  const available = staffList.filter((s) => s.status === "available").length;
  const onBreak = staffList.filter((s) => s.status === "on_break").length;
  const offToday = staffList.filter((s) => s.status === "off_today").length;

  return (
    <>
      <DashboardHeader title="Staff" breadcrumb="Provider Portal" onSearch={setSearchQ} />

      <main className="px-8 py-8">

        {/* Page Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">
              Your Team
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              Manage groomers, vets, and attendants
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-5 py-2.5 rounded-full font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Add Team Member
          </button>
        </div>

        {/* Summary Chips */}
        <div className="flex flex-wrap gap-3 mb-8">
          <div className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant/10 rounded-full px-4 py-2">
            <span className="material-symbols-outlined text-on-surface-variant text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
              group
            </span>
            <span className="font-label font-bold text-sm text-on-surface">
              {staffList.length} total
            </span>
          </div>
          <div className="flex items-center gap-2 bg-tertiary-container rounded-full px-4 py-2">
            <span className="w-2 h-2 rounded-full bg-tertiary" />
            <span className="font-label font-bold text-sm text-on-tertiary-container">
              {available} available
            </span>
          </div>
          <div className="flex items-center gap-2 bg-secondary-container rounded-full px-4 py-2">
            <span className="w-2 h-2 rounded-full bg-secondary" />
            <span className="font-label font-bold text-sm text-on-secondary-container">
              {onBreak} on break
            </span>
          </div>
          <div className="flex items-center gap-2 bg-surface-container-highest rounded-full px-4 py-2">
            <span className="w-2 h-2 rounded-full bg-outline-variant" />
            <span className="font-label font-bold text-sm text-on-surface-variant">
              {offToday} off today
            </span>
          </div>
        </div>

        {/* Staff Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {staffList.filter((m) =>
            !searchQ.trim() ||
            m.name.toLowerCase().includes(searchQ.toLowerCase()) ||
            m.role.toLowerCase().includes(searchQ.toLowerCase())
          ).map((member) => (
            <div
              key={member.id}
              className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 flex flex-col gap-5 hover:-translate-y-0.5 transition-all duration-200 editorial-shadow relative"
            >
              {/* Availability Badge — top right (display only) */}
              <div className="absolute top-5 right-5">
                <StatusBadge status={member.status} />
              </div>

              {/* Avatar + Name */}
              <div className="flex items-center gap-4 pr-20">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {member.avatarUrl ? (
                    <img src={member.avatarUrl} alt={member.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-headline font-bold text-primary text-2xl">
                      {getInitials(member.name)}
                    </span>
                  )}
                </div>
                <div>
                  <p className="font-headline font-bold text-lg text-on-surface leading-tight">
                    {member.name}
                  </p>
                  <p className="text-sm text-on-surface-variant mt-0.5">{member.role}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Since {member.joinedDate}</p>
                </div>
              </div>

              {/* Specializations */}
              <div className="flex flex-wrap gap-1.5">
                {member.specializations.map((spec) => (
                  <span
                    key={spec}
                    className="px-2.5 py-1 bg-surface-container rounded-full text-xs font-label font-bold text-on-surface"
                  >
                    {spec}
                  </span>
                ))}
              </div>

              {/* Status Picker */}
              <div className="flex gap-1.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => handleStatusChange(member.id, opt.value)}
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-full text-xs font-label font-bold transition-all active:scale-95 ${
                      member.status === opt.value
                        ? opt.chip
                        : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${member.status === opt.value ? opt.dot : "bg-outline-variant"}`} />
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Divider + Stats + Delete */}
              <div className="border-t border-outline-variant/10 pt-4 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-on-surface-variant text-base">calendar_today</span>
                  <p className="text-sm font-label font-bold text-on-surface">
                    {member.bookingsToday} booking{member.bookingsToday !== 1 ? "s" : ""} today
                  </p>
                </div>
                {deletingId === member.id ? (
                  <div className="flex flex-col items-end gap-2 max-w-[260px] text-right">
                    <p className="text-xs text-on-surface leading-snug">
                      <span className="font-label font-bold">Remove {member.name}?</span>
                      <br />
                      <span className="text-on-surface-variant">Their upcoming bookings will be unassigned and this cannot be undone.</span>
                    </p>
                    <div className="flex items-center gap-3">
                      <button onClick={() => handleDelete(member.id)} className="text-xs font-label font-bold text-error hover:underline">Yes, remove</button>
                      <button onClick={() => setDeletingId(null)} className="text-xs font-label font-bold text-on-surface-variant hover:underline">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setEditingMember(member)}
                      className="text-xs font-label font-bold text-primary hover:underline transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setHoursForMember(member)}
                      className="text-xs font-label font-bold text-on-surface-variant hover:text-primary transition-colors"
                    >
                      Schedule
                    </button>
                    <button
                      onClick={() => setDeletingId(member.id)}
                      className="text-xs font-label font-bold text-on-surface-variant hover:text-error transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

      </main>

      {showModal && (
        <AddStaffModal onAdd={handleAdd} onClose={() => setShowModal(false)} />
      )}
      {editingMember && (
        <EditStaffModal
          member={editingMember}
          onSave={handleEdit}
          onClose={() => setEditingMember(null)}
        />
      )}
      {hoursForMember && (
        <StaffHoursModal member={hoursForMember} onClose={() => setHoursForMember(null)} />
      )}
    </>
  );
}
