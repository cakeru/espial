"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { api, uploadPetPhoto } from "@/lib/api";

export default function PetEditPanel({ pet, onUpdate }: { pet: any; onUpdate?: (updated: any) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [saveError, setSaveError] = useState<string>("");
  const [deleteError, setDeleteError] = useState<string>("");

  const [previewUrl, setPreviewUrl] = useState<string | null>(pet.image && !pet.image.includes("espial_homepage") ? pet.image : null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: pet.name ?? "",
    breed: pet.breed ?? "",
    gender: (pet.gender ?? "male") as "male" | "female",
    age: pet.age !== "—" ? String(pet.age) : "",
    coatType: pet.coatType !== "—" ? pet.coatType : "",
    birthday: pet.birthday ?? "",
    weight: pet.weight !== "—" ? String(pet.weight) : "",
    sensitivity: pet.grooming?.sensitivity !== "—" ? pet.grooming?.sensitivity ?? "" : "",
    preferredStyle: pet.grooming?.preferredStyle !== "—" ? pet.grooming?.preferredStyle ?? "" : "",
    temperament: pet.grooming?.temperament !== "—" ? pet.grooming?.temperament ?? "" : "",
    groomerNotes: pet.grooming?.groomerNotes ?? "",
    vetClinicName: pet.vetClinic?.name !== "—" ? pet.vetClinic?.name ?? "" : "",
    vetClinicPhone: pet.vetClinic?.phone ?? "",
    microchipId: pet.microchipId ?? "",
    insurance: pet.insurance ?? "",
    traits: (pet.traits ?? []).join(", "),
    newWeightMonth: "",
    newWeightKg: "",
  });

  const [weightHistory, setWeightHistory] = useState<{ month: string; weight: number }[]>(
    (pet.weightHistory ?? []).map((e: any) => ({ month: e.recordedAt ?? e.month ?? "", weight: parseFloat(e.weightKg ?? e.weight ?? 0) }))
  );

  function set<K extends keyof typeof form>(key: K, val: string) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function addWeightEntry() {
    const kg = parseFloat(form.newWeightKg);
    if (!form.newWeightMonth || isNaN(kg)) return;
    setWeightHistory((prev) => [...prev, { month: form.newWeightMonth, weight: kg }]);
    set("newWeightMonth", "");
    set("newWeightKg", "");
  }

  async function handleSave() {
    setSaveError("");
    setSaving(true);
    try {
      const ageYears = form.age ? parseFloat(form.age) : undefined;
      const weightKg = form.weight ? parseFloat(form.weight) : undefined;

      if (ageYears !== undefined && !isNaN(ageYears) && ageYears > 100) {
        setSaveError("Age must be 100 years or less.");
        setSaving(false);
        return;
      }
      if (weightKg !== undefined && !isNaN(weightKg) && weightKg > 999) {
        setSaveError("Weight must be 999 kg or less.");
        setSaving(false);
        return;
      }

      let imageUrl: string | undefined;
      if (selectedFile) {
        try {
          imageUrl = await uploadPetPhoto(pet.id, selectedFile);
          setPhotoError("");
        } catch {
          setPhotoError("Photo upload failed. Other changes will still be saved.");
        }
      }

      const { pet: updated } = await api.put<{ pet: any }>(`/pets/${pet.id}`, {
        name: form.name,
        breed: form.breed,
        gender: form.gender,
        ageYears: ageYears !== undefined && !isNaN(ageYears) ? ageYears : undefined,
        weightKg: weightKg !== undefined && !isNaN(weightKg) ? weightKg : undefined,
        coatType: form.coatType || undefined,
        birthday: form.birthday || undefined,
        microchipId: form.microchipId || undefined,
        insurance: form.insurance || undefined,
        vetClinicName: form.vetClinicName || undefined,
        vetClinicPhone: form.vetClinicPhone || undefined,
        traits: form.traits ? form.traits.split(",").map((t: string) => t.trim()).filter(Boolean) : [],
        groomingNotes: {
          sensitivity: form.sensitivity,
          preferredStyle: form.preferredStyle,
          temperament: form.temperament,
          groomerNotes: form.groomerNotes,
        },
        ...(imageUrl ? { imageUrl } : {}),
      });

      onUpdate?.(updated);
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        setOpen(false);
        setSelectedFile(null);
      }, 1500);
    } catch (e: any) {
      setSaveError((e as any)?.message ?? "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleteError("");
    try {
      await api.delete(`/pets/${pet.id}`);
      router.push("/profile");
    } catch (e: any) {
      setDeleteError((e as any)?.message ?? "Failed to delete pet.");
      setConfirmDelete(false);
    }
  }

  const inputCls = "w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-4 py-3 text-sm text-on-surface font-label placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary transition-colors";

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="border-2 border-primary text-primary px-8 py-3 rounded-full font-label font-bold tracking-wide active:scale-95 transition-all hover:bg-primary/5"
      >
        Edit Profile
      </button>

      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/30 z-40 transition-opacity duration-200 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={() => setOpen(false)}
      />

      {/* Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-[500px] bg-surface-container-lowest border-l border-outline-variant/15 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-outline-variant/10 flex items-center justify-between flex-shrink-0">
          <div>
            <p className="font-headline font-bold text-lg text-on-surface">Edit Profile</p>
            <p className="text-sm text-on-surface-variant mt-0.5">{pet.name}</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">

          {/* Photo */}
          <section>
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Photo</p>
            <label className="flex items-center gap-4 cursor-pointer group">
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleFileChange} />
              <div className="w-20 h-20 rounded-full overflow-hidden bg-surface-container-high flex-shrink-0 border-2 border-outline-variant/20 group-hover:border-primary transition-colors">
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="material-symbols-outlined text-on-surface-variant text-2xl">pets</span>
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm font-label font-bold text-primary">{previewUrl ? "Change photo" : "Upload photo"}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">JPG, PNG or WebP · up to 5 MB</p>
              </div>
            </label>
            {photoError && (
              <p className="text-xs text-error mt-2">{photoError}</p>
            )}
          </section>

          {/* Basic Info */}
          <section className="space-y-3">
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Basic Info</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Name</label>
                <input type="text" value={form.name} onChange={(e) => set("name", e.target.value)} className={inputCls} placeholder="e.g. Barnaby" />
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Breed</label>
                <input type="text" value={form.breed} onChange={(e) => set("breed", e.target.value)} className={inputCls} placeholder="e.g. Golden Retriever" />
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Age (years)</label>
                <input type="number" min={0} max={30} step={0.5} value={form.age} onChange={(e) => set("age", e.target.value)} className={inputCls} placeholder="e.g. 3" />
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Gender</label>
                <div className="flex gap-2">
                  <button onClick={() => setForm((p) => ({ ...p, gender: "male" }))} className={`flex-1 py-3 rounded-xl border-2 font-label font-bold text-sm transition-all ${form.gender === "male" ? "border-primary bg-primary/5 text-primary" : "border-outline-variant/20 text-on-surface-variant"}`}>Male</button>
                  <button onClick={() => setForm((p) => ({ ...p, gender: "female" }))} className={`flex-1 py-3 rounded-xl border-2 font-label font-bold text-sm transition-all ${form.gender === "female" ? "border-primary bg-primary/5 text-primary" : "border-outline-variant/20 text-on-surface-variant"}`}>Female</button>
                </div>
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Coat Type</label>
                <input type="text" value={form.coatType} onChange={(e) => set("coatType", e.target.value)} className={inputCls} placeholder="e.g. Double coat" />
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Birthday</label>
                <input type="date" value={form.birthday} onChange={(e) => set("birthday", e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-xs text-on-surface-variant mb-1.5">Traits (comma-separated)</label>
              <input type="text" value={form.traits} onChange={(e) => set("traits", e.target.value)} className={inputCls} placeholder="e.g. Gentle, Loves water, Shy around strangers" />
            </div>
          </section>

          {/* Weight */}
          <section>
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Current Weight</p>
            <div className="flex items-center gap-3 bg-surface-container-low rounded-xl p-4">
              <button onClick={() => set("weight", String(Math.max(0, parseFloat(form.weight || "0") - 0.5).toFixed(1)))} className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95 flex-shrink-0">
                <span className="material-symbols-outlined text-on-surface-variant text-base">remove</span>
              </button>
              <div className="flex-1 text-center">
                <p className="text-3xl font-headline font-extrabold text-primary">{parseFloat(form.weight || "0").toFixed(1)}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">kilograms</p>
              </div>
              <button onClick={() => set("weight", String((parseFloat(form.weight || "0") + 0.5).toFixed(1)))} className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95 flex-shrink-0">
                <span className="material-symbols-outlined text-on-surface-variant text-base">add</span>
              </button>
            </div>
          </section>

          {/* Log weight entry */}
          <section>
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Log Weight Entry</p>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="Month (e.g. Dec 2026)" value={form.newWeightMonth} onChange={(e) => set("newWeightMonth", e.target.value)} className={inputCls} />
                <input type="number" placeholder="Weight (kg)" value={form.newWeightKg} onChange={(e) => set("newWeightKg", e.target.value)} step="0.1" min="0" className={inputCls} />
              </div>
              <button onClick={addWeightEntry} disabled={!form.newWeightMonth || !form.newWeightKg} className="w-full py-2.5 rounded-full border border-primary text-primary font-label font-bold text-sm hover:bg-primary/5 active:scale-95 transition-all disabled:opacity-40 disabled:pointer-events-none">
                Add Entry
              </button>
              {weightHistory.length > 0 && (
                <div className="space-y-1.5">
                  {[...weightHistory].reverse().slice(0, 3).map((e, i) => (
                    <div key={i} className="flex items-center justify-between px-3 py-2 bg-surface-container-low rounded-lg">
                      <span className="text-xs text-on-surface-variant font-label">{e.month}</span>
                      <span className="text-xs font-label font-bold text-on-surface">{e.weight} kg</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Grooming Profile */}
          <section className="space-y-3">
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Grooming Profile</p>
            <div>
              <label className="block text-xs text-on-surface-variant mb-1.5">Temperament</label>
              <input type="text" value={form.temperament} onChange={(e) => set("temperament", e.target.value)} className={inputCls} placeholder="e.g. Calm, Gentle, Anxious around noise" />
            </div>
            <div>
              <label className="block text-xs text-on-surface-variant mb-1.5">Sensitivity</label>
              <input type="text" value={form.sensitivity} onChange={(e) => set("sensitivity", e.target.value)} className={inputCls} placeholder="e.g. Sensitive paws, Ear sensitivity" />
            </div>
            <div>
              <label className="block text-xs text-on-surface-variant mb-1.5">Preferred Style</label>
              <input type="text" value={form.preferredStyle} onChange={(e) => set("preferredStyle", e.target.value)} className={inputCls} placeholder="e.g. Breed cut, Puppy trim" />
            </div>
            <div>
              <label className="block text-xs text-on-surface-variant mb-1.5">Groomer Notes</label>
              <textarea value={form.groomerNotes} onChange={(e) => set("groomerNotes", e.target.value)} rows={3} placeholder="Special instructions for groomers…" className={`${inputCls} resize-none`} />
            </div>
          </section>

          {/* Vet & Medical */}
          <section className="space-y-3">
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Vet & Medical</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Vet Clinic</label>
                <input type="text" value={form.vetClinicName} onChange={(e) => set("vetClinicName", e.target.value)} className={inputCls} placeholder="Clinic name" />
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Vet Phone</label>
                <input type="text" value={form.vetClinicPhone} onChange={(e) => set("vetClinicPhone", e.target.value)} className={inputCls} placeholder="+63 9XX XXX XXXX" />
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Microchip ID</label>
                <input type="text" value={form.microchipId} onChange={(e) => set("microchipId", e.target.value)} className={inputCls} placeholder="e.g. 985XXXXXXXXXX" />
              </div>
              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Insurance</label>
                <input type="text" value={form.insurance} onChange={(e) => set("insurance", e.target.value)} className={inputCls} placeholder="Provider name" />
              </div>
            </div>
          </section>

        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t border-outline-variant/10 flex-shrink-0 space-y-3">
          {saveError && (
            <div className="flex items-start gap-2 px-4 py-3 bg-error/8 border border-error/20 rounded-xl">
              <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">error</span>
              <p className="text-xs text-error leading-relaxed">{saveError}</p>
            </div>
          )}
          {saved ? (
            <div className="flex items-center justify-center gap-2 py-3 bg-tertiary-container rounded-full">
              <span className="material-symbols-outlined text-on-tertiary-container text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              <p className="text-sm font-label font-bold text-on-tertiary-container">Profile updated</p>
            </div>
          ) : (
            <div className="flex gap-3">
              <button onClick={() => setOpen(false)} className="flex-1 py-3 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving} className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-60">
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          )}
          <div className="flex flex-col items-center gap-2">
            {deleteError && (
              <div className="w-full flex items-start gap-2 px-4 py-3 bg-error/8 border border-error/20 rounded-xl">
                <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">error</span>
                <p className="text-xs text-error leading-relaxed">{deleteError}</p>
              </div>
            )}
            {!confirmDelete ? (
              <button onClick={() => setConfirmDelete(true)} className="text-error text-sm font-bold hover:underline">
                Remove Pet
              </button>
            ) : (
              <div className="flex flex-col items-center gap-2 w-full">
                <p className="text-xs text-on-surface-variant text-center leading-relaxed">
                  This will remove {pet.name} from your profile. Past booking records will stay with the providers you&rsquo;ve worked with.
                </p>
                <div className="flex items-center gap-3">
                  <button onClick={handleDelete} className="text-sm font-bold text-error">Yes, remove</button>
                  <button onClick={() => setConfirmDelete(false)} className="text-sm text-on-surface-variant">Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
