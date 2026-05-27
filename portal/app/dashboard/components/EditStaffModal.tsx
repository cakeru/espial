"use client";

import { useState, useEffect, useRef, type FormEvent, type ChangeEvent } from "react";
import { api } from "../lib/api";

const ROLES = ["Senior Groomer", "Groomer", "Veterinarian", "Boarding Attendant", "Trainer", "Therapist"];

type StaffMember = {
  id: string;
  name: string;
  role: string;
  joinedDate?: string | number;
  specializations: string[];
  bookingsToday?: number;
  status?: string;
  avatarUrl?: string | null;
};

type Props = {
  member: StaffMember;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onSave: (updated: any) => void;
  onClose: () => void;
};

export default function EditStaffModal({ member, onSave, onClose }: Props) {
  const [name, setName] = useState(member.name);
  const [role, setRole] = useState(member.role);
  const [specs, setSpecs] = useState(member.specializations.join(", "));
  const [avatarPreview, setAvatarPreview] = useState<string | null>(member.avatarUrl ?? null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  function getInitials(n: string) {
    return n.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("Name is required."); return; }
    setSaving(true);
    setError("");
    try {
      let latestAvatarUrl = member.avatarUrl ?? null;

      // Upload avatar first if a new file was chosen
      if (avatarFile) {
        const formData = new FormData();
        formData.append("file", avatarFile);
        const res = await api.upload<{ staff: any }>(`/staff/${member.id}/avatar`, formData);
        latestAvatarUrl = res.staff.avatarUrl ?? latestAvatarUrl;
      }

      // Patch name / role / specializations
      const specializations = specs.split(",").map((s) => s.trim()).filter(Boolean);
      const res = await api.patch<{ staff: any }>(`/staff/${member.id}`, {
        name: name.trim(),
        role,
        specializations,
      });
      const updated = res?.staff ?? { ...member, name: name.trim(), role, specializations, avatarUrl: latestAvatarUrl };
      onSave({ ...updated, avatarUrl: latestAvatarUrl });
      onClose();
    } catch (err: any) {
      setError((err as any)?.message ?? "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-stone-100">
          <div>
            <h2 className="font-headline font-bold text-lg text-on-surface">Edit Team Member</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">Update profile info and photo</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-stone-100 flex items-center justify-center transition-colors active:scale-95"
          >
            <span className="material-symbols-outlined text-on-surface-variant text-[18px]">close</span>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">

          {/* Avatar Upload */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative group w-20 h-20 rounded-2xl overflow-hidden focus:outline-none"
            >
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-primary/10 flex items-center justify-center">
                  <span className="font-headline font-bold text-primary text-2xl">
                    {getInitials(name || member.name)}
                  </span>
                </div>
              )}
              {/* Overlay on hover */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="material-symbols-outlined text-white text-xl">photo_camera</span>
              </div>
            </button>
            <p className="text-[11px] text-on-surface-variant">Click photo to change</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* Name */}
          <div>
            <label className="block font-label font-bold text-xs text-on-surface-variant uppercase tracking-widest mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => { setName(e.target.value); setError(""); }}
              placeholder="e.g. Sofia Ramos"
              className="w-full bg-surface-container rounded-xl px-4 py-2.5 text-sm font-body border border-outline-variant/20 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
            />
            {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
          </div>

          {/* Role */}
          <div>
            <label className="block font-label font-bold text-xs text-on-surface-variant uppercase tracking-widest mb-1.5">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full bg-surface-container rounded-xl px-4 py-2.5 text-sm font-body border border-outline-variant/20 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all appearance-none"
            >
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              {/* Keep the current role even if it's not in the predefined list */}
              {!ROLES.includes(role) && <option value={role}>{role}</option>}
            </select>
          </div>

          {/* Specializations */}
          <div>
            <label className="block font-label font-bold text-xs text-on-surface-variant uppercase tracking-widest mb-1.5">
              Specializations
            </label>
            <input
              type="text"
              value={specs}
              onChange={(e) => setSpecs(e.target.value)}
              placeholder="e.g. Double Coat, De-shed, Silk Cut"
              className="w-full bg-surface-container rounded-xl px-4 py-2.5 text-sm font-body border border-outline-variant/20 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
            />
            <p className="text-[11px] text-on-surface-variant mt-1">Separate with commas</p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl font-label font-bold text-sm border border-outline-variant/30 text-on-surface-variant hover:bg-surface-container transition-all active:scale-95 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl font-label font-bold text-sm bg-gradient-to-r from-primary to-primary-dim text-on-primary shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {saving && (
                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              )}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
