"use client";

import { useState } from "react";

type Variant = "card" | "button";

type Species = "dog" | "cat" | "rabbit" | "bird" | "reptile" | "small_mammal" | "other";

const SPECIES_OPTIONS: { value: Species; label: string; icon: string }[] = [
  { value: "dog", label: "Dog", icon: "pets" },
  { value: "cat", label: "Cat", icon: "cruelty_free" },
  { value: "rabbit", label: "Rabbit", icon: "cruelty_free" },
  { value: "bird", label: "Bird", icon: "flight" },
  { value: "reptile", label: "Reptile", icon: "lizard" },
  { value: "small_mammal", label: "Small Mammal", icon: "pet_supplies" },
  { value: "other", label: "Other", icon: "more_horiz" },
];

export type Pet = {
  name: string;
  breed: string;
  species: Species;
  gender: "male" | "female";
  age: string;
  weight: string;
  coatType: string;
  notes: string;
  file?: File;
};

export default function AddCompanionModal({
  variant = "button",
  onAdd,
}: {
  variant?: Variant;
  onAdd?: (pet: Pet) => void;
}) {
  const [open, setOpen] = useState(false);
  const [species, setSpecies] = useState<Species>("dog");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [name, setName] = useState("");
  const [breed, setBreed] = useState("");
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [coatType, setCoatType] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  function closeModal() {
    setOpen(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleAdd() {
    if (!name.trim()) return;
    onAdd?.({ name: name.trim(), breed, species, gender, age, weight, coatType, notes, file: selectedFile ?? undefined });
    setName("");
    setBreed("");
    setAge("");
    setWeight("");
    setCoatType("");
    setNotes("");
    setSpecies("dog");
    setGender("male");
    setSelectedFile(null);
    setPreviewUrl(null);
    closeModal();
  }

  return (
    <>
      {/* Trigger */}
      {variant === "card" ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-3 bg-surface-container-lowest border-2 border-dashed border-outline-variant rounded-xl px-4 py-3 hover:border-primary hover:bg-primary-container/10 transition-all active:scale-95 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center flex-shrink-0 group-hover:bg-primary-container transition-colors">
            <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors text-base">
              add
            </span>
          </div>
          <p className="text-sm font-bold text-on-surface-variant group-hover:text-primary transition-colors">
            Introduce a New Companion
          </p>
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="text-primary font-label text-sm font-bold uppercase tracking-widest active:scale-95 transition-all hover:text-primary-dim"
        >
          + Introduce a New Companion
        </button>
      )}

      {/* Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={closeModal}
        >
          <div
            className="bg-surface-container-lowest rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-outline-variant/10">
              <div>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-0.5">
                  New Companion
                </p>
                <h2 className="font-headline font-bold text-on-surface text-xl">
                  Introduce Your Companion
                </h2>
              </div>
              <button
                onClick={closeModal}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-colors active:scale-95"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-base">
                  close
                </span>
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Photo Upload */}
              <div>
                <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                  Photo
                </label>
                <label className="border-2 border-dashed border-outline-variant/40 rounded-xl p-8 flex flex-col items-center gap-3 hover:border-primary/40 transition-colors cursor-pointer bg-surface-container-low group">
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleFileChange} />
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="w-20 h-20 rounded-full object-cover" />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-surface-container-high flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                      <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors text-2xl">
                        add_a_photo
                      </span>
                    </div>
                  )}
                  <p className="text-sm font-bold text-on-surface-variant group-hover:text-primary transition-colors">
                    {previewUrl ? "Change photo" : "Upload a photo"}
                  </p>
                  <p className="text-xs text-on-surface-variant/60">JPG, PNG or WebP, up to 5 MB</p>
                </label>
              </div>

              {/* Species Picker */}
              <div>
                <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                  Species
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {SPECIES_OPTIONS.map((sp) => (
                    <button
                      key={sp.value}
                      onClick={() => setSpecies(sp.value)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all active:scale-95 ${
                        species === sp.value
                          ? "border-primary bg-primary/5"
                          : "border-outline-variant/20 hover:border-primary/40"
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-xl ${
                          species === sp.value ? "text-primary" : "text-on-surface-variant"
                        }`}
                        style={{ fontVariationSettings: species === sp.value ? "FILL 1" : "FILL 0" }}
                      >
                        {sp.icon}
                      </span>
                      <span
                        className={`font-label font-bold text-xs text-center leading-tight ${
                          species === sp.value ? "text-on-surface" : "text-on-surface-variant"
                        }`}
                      >
                        {sp.label}
                      </span>
                      {species === sp.value && (
                        <span
                          className="material-symbols-outlined text-primary text-xs"
                          style={{ fontVariationSettings: "FILL 1" }}
                        >
                          check_circle
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Name & Breed */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                    Name <span className="text-red-400 ml-0.5">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Barnaby"
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-4 py-3 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                    Breed
                  </label>
                  <input
                    type="text"
                    value={breed}
                    onChange={(e) => setBreed(e.target.value)}
                    placeholder="e.g. Golden Retriever"
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-4 py-3 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                  />
                </div>
              </div>

              {/* Gender & Age */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                    Gender
                  </label>
                  <div className="flex gap-3">
                    <button
                      onClick={() => setGender("male")}
                      className={`flex-1 py-3 rounded-lg border-2 font-label font-bold text-sm transition-all active:scale-95 ${gender === "male" ? "border-primary bg-primary/5 text-primary" : "border-outline-variant/20 text-on-surface-variant hover:border-primary/40"}`}
                    >
                      Male
                    </button>
                    <button
                      onClick={() => setGender("female")}
                      className={`flex-1 py-3 rounded-lg border-2 font-label font-bold text-sm transition-all active:scale-95 ${gender === "female" ? "border-primary bg-primary/5 text-primary" : "border-outline-variant/20 text-on-surface-variant hover:border-primary/40"}`}
                    >
                      Female
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                    Age
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g. 3"
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-4 py-3 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                  />
                </div>
              </div>

              {/* Weight & Coat Type */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                    Weight
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      placeholder="e.g. 28"
                      className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-4 py-3 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all pr-12"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant font-label font-bold">
                      kg
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                    Coat Type{" "}
                    <span className="normal-case tracking-normal font-normal text-on-surface-variant/50 ml-1">
                      Optional
                    </span>
                  </label>
                  <input
                    type="text"
                    value={coatType}
                    onChange={(e) => setCoatType(e.target.value)}
                    placeholder="e.g. Double coat"
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-4 py-3 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                  Notes for Groomer{" "}
                  <span className="normal-case tracking-normal font-normal text-on-surface-variant/50 ml-1">
                    Optional
                  </span>
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any sensitivities, preferred handling techniques, or things your groomer should know…"
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-4 py-3 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all resize-none leading-relaxed"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={closeModal}
                  className="flex-1 py-3.5 rounded-full border-2 border-outline-variant text-on-surface font-label font-bold tracking-wide uppercase active:scale-95 transition-all hover:border-primary hover:text-primary"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAdd}
                  disabled={!name.trim()}
                  className="flex-1 py-3.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Add Companion
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
