"use client";

import { useState, useEffect } from "react";
import { api } from "../../lib/api";

type CareRecordFormProps = {
  bookingId: string;
  mode?: "complete" | "amend" | "edit";
  defaultType?: "grooming" | "vet";
  defaultAttendantName?: string;
  defaultAttendantRole?: string;
  initialValues?: any | null;
  onSuccess?: (updated?: any) => void;
  onClose: () => void;
};

const MOOD_OPTS = [
  { value: "calm", label: "Calm", icon: "self_improvement" },
  { value: "nervous", label: "Nervous", icon: "psychology" },
  { value: "happy", label: "Happy", icon: "mood" },
  { value: "playful", label: "Playful", icon: "stadia_controller" },
  { value: "aggressive", label: "Aggressive", icon: "warning" },
];

const HEALTH_FIELDS = [
  { key: "fleasTicks", label: "Fleas / Ticks", icon: "bug_report", type: "tri" },
  { key: "skinCondition", label: "Skin / Coat", icon: "texture", options: ["normal", "dry", "hotspots", "lumps", "rash"] },
  { key: "earCondition", label: "Ears", icon: "hearing", options: ["clean", "dirty", "infection", "odor"] },
  { key: "eyeCondition", label: "Eyes", icon: "visibility", options: ["clear", "discharge", "redness", "staining"] },
  { key: "nailCondition", label: "Nails / Paws", icon: "content_cut", options: ["normal", "overgrown", "split", "quicked"] },
  { key: "teethCondition", label: "Teeth / Mouth", icon: "dentistry", options: ["clean", "tartar", "badBreath", "missing"] },
  { key: "analGlands", label: "Anal Glands", icon: "troubleshoot", options: ["na", "normal", "expressed", "inflamed"] },
  { key: "behavior", label: "Behavior", icon: "pets", options: ["friendly", "shy", "anxious", "aggressive"] },
];

export default function CareRecordForm({
  bookingId, mode = "amend", defaultType = "grooming",
  defaultAttendantName = "", defaultAttendantRole = "",
  initialValues, onSuccess, onClose,
}: CareRecordFormProps) {
  const iv = initialValues ?? {};
  const [type, setType] = useState<"grooming" | "vet">(iv.type ?? defaultType);
  const [summary, setSummary] = useState(iv.summary ?? "");
  const [attendantName, setAttendantName] = useState(iv.attendantName ?? defaultAttendantName);
  const [attendantRole, setAttendantRole] = useState(iv.attendantRole ?? defaultAttendantRole);
  const [servicesPerformed, setServicesPerformed] = useState<string[]>(iv.servicesPerformed ?? []);
  const [serviceInput, setServiceInput] = useState("");
  const [productsUsed, setProductsUsed] = useState<string[]>(iv.productsUsed ?? []);
  const [productInput, setProductInput] = useState("");
  const [notes, setNotes] = useState(iv.notes ?? "");
  const [nextRecommended, setNextRecommended] = useState(iv.nextRecommended ?? "");
  const [weightKg, setWeightKg] = useState(iv.weightKg ?? "");
  const [mood, setMood] = useState(iv.mood ?? "");
  const [healthFlags, setHealthFlags] = useState<any>(iv.healthFlags ?? {});
  const [productRecommendations, setProductRecommendations] = useState<string[]>(iv.productRecommendations ?? []);
  const [recInput, setRecInput] = useState("");
  const [temperature, setTemperature] = useState(iv.temperature ?? "");
  const [heartRate, setHeartRate] = useState(iv.heartRate ?? "");
  const [respiratoryRate, setRespiratoryRate] = useState(iv.respiratoryRate ?? "");
  const [bcs, setBcs] = useState(iv.bcs ?? "");
  const [assessment, setAssessment] = useState(iv.assessment ?? "");
  const [diagnosis, setDiagnosis] = useState(iv.diagnosis ?? "");
  const [medications, setMedications] = useState<any[]>(iv.medications ?? []);
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [vaccinations, setVaccinations] = useState<any[]>(iv.vaccinations ?? []);
  const [vacName, setVacName] = useState("");
  const [vacDate, setVacDate] = useState("");
  const [followUp, setFollowUp] = useState(iv.followUp ?? "");
  const [alertNotes, setAlertNotes] = useState(iv.alertNotes ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addTag(list: string[], setList: (v: string[]) => void, input: string, setInput: (v: string) => void) {
    const val = input.trim();
    if (val && !list.includes(val)) setList([...list, val]);
    setInput("");
  }
  function removeTag(list: string[], setList: (v: string[]) => void, tag: string) {
    setList(list.filter((t) => t !== tag));
  }

  function SectionTitle({ label, badge }: { label: string; badge?: string }) {
    return (
      <div className="flex items-center gap-2 mb-3">
        <div className="h-4 w-0.5 rounded-full bg-primary" />
        <p className="text-xs font-label font-bold uppercase tracking-[0.15em] text-primary">{label}</p>
        {badge && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant font-label font-bold uppercase tracking-wider">{badge}</span>}
      </div>
    );
  }

  function ClinVar({ label, value, unit }: { label: string; value: string; unit?: string }) {
    return (
      <div className="bg-surface-container-low rounded-xl px-4 py-3 border border-outline-variant/10">
        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-1">{label}</p>
        <div className="flex items-baseline gap-1">
          <span className="text-lg font-headline font-extrabold text-on-surface tracking-tight">{value || "\u2014\u2014"}</span>
          {unit && <span className="text-xs text-on-surface-variant font-label">{unit}</span>}
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!summary.trim()) { setError("Summary is required."); return; }
    if (!attendantName.trim()) { setError("Attendant name is required."); return; }
    if (!attendantRole.trim()) { setError("Attendant role is required."); return; }
    if (servicesPerformed.length === 0) { setError("At least one service performed is required."); return; }
    setError(null);
    setLoading(true);
    try {
      const payload: any = {
        type, summary: summary.trim(), attendantName: attendantName.trim(),
        attendantRole: attendantRole.trim(), servicesPerformed, productsUsed,
        notes: notes.trim() || undefined,
        nextRecommended: nextRecommended.trim() || undefined,
        photoUrls: iv.photoUrls ?? [], weightKg: weightKg.trim() || undefined,
        mood: mood || undefined,
        healthFlags: Object.keys(healthFlags).length > 0 ? healthFlags : undefined,
        productRecommendations,
        temperature: temperature.trim() || undefined,
        heartRate: heartRate.trim() || undefined,
        respiratoryRate: respiratoryRate.trim() || undefined,
        bcs: bcs || undefined,
        assessment: assessment.trim() || undefined,
        diagnosis: diagnosis.trim() || undefined,
        medications: medications.length > 0 ? medications : undefined,
        vaccinations: vaccinations.length > 0 ? vaccinations : undefined,
        followUp: followUp.trim() || undefined,
        alertNotes: alertNotes.trim() || undefined,
      };
      let result: any;
      if (mode === "edit") {
        result = await api.patch<{ careRecord: any }>("/bookings/" + bookingId + "/care-record", payload);
      } else {
        result = await api.post<{ careRecord: any }>("/bookings/" + bookingId + "/care-record", payload);
      }
      onSuccess?.(result?.careRecord);
    } catch (err: any) {
      setError((err as any)?.message ?? "Failed to save care record.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={mode === "complete" ? undefined : onClose}>
      <div className="absolute inset-0 bg-on-surface/40 backdrop-blur-sm" />
      <div className="relative bg-surface rounded-3xl shadow-2xl w-full max-w-2xl max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-outline-variant/10 sticky top-0 bg-surface rounded-t-3xl z-10">
          <div>
            <p className="text-[10px] font-label font-bold uppercase tracking-[0.2em] text-primary">Medical Record</p>
            <h2 className="font-headline font-bold text-xl text-on-surface leading-tight mt-0.5">
              {mode === "complete" ? "Complete Visit" : mode === "edit" ? "Edit Record" : "Clinical Notes"}
            </h2>
          </div>
          {mode !== "complete" && (
            <button onClick={onClose} className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-all active:scale-95">
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          )}
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-6">
          <div>
            <SectionTitle label="Visit Type" />
            <div className="flex gap-3">
              {(["grooming", "vet"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setType(t)}
                  className={"flex-1 py-2.5 rounded-xl font-label font-bold text-sm transition-all active:scale-95 " + (type === t ? "bg-primary text-on-primary shadow-md" : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container")}>
                  {t === "grooming" ? "\u2702 Grooming" : "\uD83D\uDC89 Veterinary"}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
            <SectionTitle label="Vital Signs" badge={type === "vet" ? "Required for vet" : "Optional"} />
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-4">
              <ClinVar label="Temp \u00B0C" value={temperature} unit="\u00B0C" />
              <ClinVar label="Heart Rate" value={heartRate} unit="bpm" />
              <ClinVar label="Resp. Rate" value={respiratoryRate} unit="/min" />
              <ClinVar label="BCS" value={bcs} unit="/9" />
              <ClinVar label="Weight" value={weightKg} unit="kg" />
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              <input value={temperature} onChange={(e) => setTemperature(e.target.value)} placeholder="38.5" type="number" step="0.1" className="bg-surface-container rounded-lg px-3 py-2 text-[13px] text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 text-center font-mono" />
              <input value={heartRate} onChange={(e) => setHeartRate(e.target.value)} placeholder="80" type="number" className="bg-surface-container rounded-lg px-3 py-2 text-[13px] text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 text-center font-mono" />
              <input value={respiratoryRate} onChange={(e) => setRespiratoryRate(e.target.value)} placeholder="20" type="number" className="bg-surface-container rounded-lg px-3 py-2 text-[13px] text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 text-center font-mono" />
              <select value={bcs} onChange={(e) => setBcs(e.target.value)} className="bg-surface-container rounded-lg px-3 py-2 text-[13px] text-on-surface outline-none focus:ring-2 focus:ring-primary/30 text-center font-mono">
                <option value="">BCS</option>
                {[1,2,3,4,5,6,7,8,9].map((n) => <option key={n} value={String(n)}>{n}/9</option>)}
              </select>
              <input value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="12.5" type="number" step="0.1" className="bg-surface-container rounded-lg px-3 py-2 text-[13px] text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 text-center font-mono" />
            </div>
          </div>
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
            <SectionTitle label="Subjective" badge="Reason for visit" />
            <input value={summary} onChange={(e) => setSummary(e.target.value)}
              placeholder={type === "vet" ? "e.g. Annual checkup, limping, ear infection" : "e.g. Full groom \u2014 bath, trim & nail clip"}
              className="w-full bg-surface-container rounded-xl px-4 py-3 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 transition-all" />
          </div>
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
            <SectionTitle label="Objective" badge="Physical exam findings" />
            <p className="text-[11px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-2">Mood / Temperament</p>
            <div className="flex gap-1.5 flex-wrap mb-4">
              {MOOD_OPTS.map((m) => (
                <button key={m.value} type="button" onClick={() => setMood(mood === m.value ? "" : m.value)}
                  className={"flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-label font-bold transition-all active:scale-95 " + (mood === m.value ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high")}>
                  <span className="material-symbols-outlined text-sm">{m.icon}</span> {m.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-2">Body Systems</p>
            <div className="space-y-1.5">
              {HEALTH_FIELDS.map((f) => (
                <div key={f.key} className="flex items-center justify-between bg-surface-container rounded-xl px-4 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 w-28">
                    <span className="material-symbols-outlined text-sm text-on-surface-variant">{f.icon}</span>
                    <span className="text-xs font-label font-semibold text-on-surface truncate">{f.label}</span>
                  </div>
                  <div className="flex gap-1 flex-wrap justify-end">
                    {(f as any).type === "tri" ? (
                      ["na", "false", "true"].map((v) => (
                        <button key={v} type="button" onClick={() => setHealthFlags((h: any) => ({ ...h, [f.key]: v === "na" ? undefined : v === "true" }))}
                          className={"px-2.5 py-1 rounded-full text-[10px] font-label font-bold transition-all whitespace-nowrap " + (
                            ((healthFlags[f.key] === undefined || healthFlags[f.key] === null) && v === "na") ||
                            (healthFlags[f.key] === false && v === "false") ||
                            (healthFlags[f.key] === true && v === "true")
                              ? "bg-primary text-on-primary" : "bg-surface-container-highest text-on-surface-variant hover:bg-surface-container-high")}>
                          {v === "na" ? "N/A" : v === "false" ? "\u2713 Clear" : "Found \u2717"}
                        </button>
                      ))
                    ) : (
                      (f as any).options.map((opt: string) => (
                        <button key={opt} type="button" onClick={() => setHealthFlags((h: any) => ({ ...h, [f.key]: (h[f.key] || "") === opt ? undefined : opt }))}
                          className={"px-2.5 py-1 rounded-full text-[10px] font-label font-bold capitalize transition-all whitespace-nowrap " + (
                            (healthFlags[f.key] || "na") === opt ? "bg-primary text-on-primary" : "bg-surface-container-highest text-on-surface-variant hover:bg-surface-container-high")}>
                          {opt.replace(/([A-Z])/g, " $1").trim()}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
              placeholder="Additional observations, behavior notes, coat condition, any abnormalities found during examination\u2026"
              className="w-full bg-surface-container rounded-xl mt-3 px-4 py-3 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 transition-all resize-none" />
          </div>
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
            <SectionTitle label="Assessment" />
            <textarea value={assessment} onChange={(e) => setAssessment(e.target.value)} rows={3}
              placeholder="Clinical assessment, findings, and professional observations\u2026"
              className="w-full bg-surface-container rounded-xl px-4 py-3 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 transition-all resize-none" />
            {type === "vet" && (
              <div className="mt-3">
                <p className="text-[11px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-2">Diagnosis</p>
                <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="e.g. Otitis externa, Periodontal disease\u2026"
                  className="w-full bg-surface-container rounded-xl px-4 py-3 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 transition-all" />
              </div>
            )}
          </div>
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
            <SectionTitle label="Plan" badge="Services performed" />
            <p className="text-[11px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-2">Services Performed <span className="text-error">*</span></p>
            <div className="flex gap-2 mb-2">
              <input value={serviceInput} onChange={(e) => setServiceInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(servicesPerformed, setServicesPerformed, serviceInput, setServiceInput); } }}
                placeholder="e.g. Bath & Blow Dry \u2014 press Enter\u2026" className="flex-1 bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
              <button type="button" onClick={() => addTag(servicesPerformed, setServicesPerformed, serviceInput, setServiceInput)} className="px-4 py-2.5 bg-primary text-on-primary rounded-xl font-label font-bold text-sm active:scale-95">Add</button>
            </div>
            {servicesPerformed.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-4">
                {servicesPerformed.map((s) => (
                  <span key={s} className="flex items-center gap-1 px-2.5 py-1 bg-primary/10 text-primary rounded-full text-xs font-label font-bold">
                    {s}<button type="button" onClick={() => removeTag(servicesPerformed, setServicesPerformed, s)} className="hover:text-error"><span className="material-symbols-outlined text-xs leading-none">close</span></button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-2">Products Used</p>
            <div className="flex gap-2 mb-2">
              <input value={productInput} onChange={(e) => setProductInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(productsUsed, setProductsUsed, productInput, setProductInput); } }}
                placeholder="e.g. Oatmeal Shampoo" className="flex-1 bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
              <button type="button" onClick={() => addTag(productsUsed, setProductsUsed, productInput, setProductInput)} className="px-4 py-2.5 bg-surface-container-high text-on-surface rounded-xl font-label font-bold text-sm active:scale-95">Add</button>
            </div>
            {productsUsed.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-4">
                {productsUsed.map((p) => (
                  <span key={p} className="flex items-center gap-1 px-2.5 py-1 bg-surface-container-high text-on-surface rounded-full text-xs font-label font-bold">
                    {p}<button type="button" onClick={() => removeTag(productsUsed, setProductsUsed, p)} className="hover:text-error"><span className="material-symbols-outlined text-xs leading-none">close</span></button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-2">Product Recommendations</p>
            <div className="flex gap-2 mb-2">
              <input value={recInput} onChange={(e) => setRecInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const v = recInput.trim(); if (v && !productRecommendations.includes(v)) setProductRecommendations([...productRecommendations, v]); setRecInput(""); } }}
                placeholder="e.g. Oatmeal Shampoo \u2014 recommended for sensitive skin" className="flex-1 bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
              <button type="button" onClick={() => { const v = recInput.trim(); if (v && !productRecommendations.includes(v)) setProductRecommendations([...productRecommendations, v]); setRecInput(""); }} className="px-4 py-2.5 bg-tertiary text-on-tertiary rounded-xl font-label font-bold text-sm active:scale-95">Add</button>
            </div>
            {productRecommendations.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-4">
                {productRecommendations.map((r) => (
                  <span key={r} className="flex items-center gap-1 px-2.5 py-1 bg-tertiary/10 text-tertiary rounded-full text-xs font-label font-bold">
                    <span className="material-symbols-outlined text-xs">recommend</span> {r}
                    <button type="button" onClick={() => setProductRecommendations(productRecommendations.filter((x) => x !== r))} className="hover:text-error"><span className="material-symbols-outlined text-xs leading-none">close</span></button>
                  </span>
                ))}
              </div>
            )}
          </div>
          {type === "vet" && (
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
              <SectionTitle label="Medications" badge="Prescribed" />
              <div className="grid grid-cols-3 gap-2 mb-2">
                <input value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Medication name" className="bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
                <input value={medDosage} onChange={(e) => setMedDosage(e.target.value)} placeholder="Dosage (e.g. 5mg BID)" className="bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
                <button type="button" onClick={() => { if (medName.trim() && medDosage.trim()) { setMedications([...medications, { name: medName.trim(), dosage: medDosage.trim() }]); setMedName(""); setMedDosage(""); } }} className="py-2.5 bg-primary text-on-primary rounded-xl font-label font-bold text-sm active:scale-95">Add</button>
              </div>
              {medications.length > 0 && (
                <div className="space-y-1.5">
                  {medications.map((m, i) => (
                    <div key={i} className="flex items-center justify-between bg-surface-container rounded-xl px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-sm text-tertiary">medication</span>
                        <span className="text-sm font-label font-bold text-on-surface">{m.name}</span>
                        <span className="text-xs text-on-surface-variant">{m.dosage}</span>
                      </div>
                      <button type="button" onClick={() => setMedications(medications.filter((_, j) => j !== i))} className="text-on-surface-variant hover:text-error"><span className="material-symbols-outlined text-sm">close</span></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {type === "vet" && (
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
              <SectionTitle label="Vaccinations" />
              <div className="grid grid-cols-3 gap-2 mb-2">
                <input value={vacName} onChange={(e) => setVacName(e.target.value)} placeholder="Vaccine name" className="bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
                <input value={vacDate} onChange={(e) => setVacDate(e.target.value)} placeholder="Date given" type="date" className="bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
                <button type="button" onClick={() => { if (vacName.trim() && vacDate.trim()) { setVaccinations([...vaccinations, { name: vacName.trim(), date: vacDate.trim() }]); setVacName(""); setVacDate(""); } }} className="py-2.5 bg-primary text-on-primary rounded-xl font-label font-bold text-sm active:scale-95">Add</button>
              </div>
              {vaccinations.length > 0 && (
                <div className="space-y-1.5">
                  {vaccinations.map((v, i) => (
                    <div key={i} className="flex items-center justify-between bg-surface-container rounded-xl px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-sm text-tertiary">vaccines</span>
                        <span className="text-sm font-label font-bold text-on-surface">{v.name}</span>
                        <span className="text-xs text-on-surface-variant">{v.date}</span>
                      </div>
                      <button type="button" onClick={() => setVaccinations(vaccinations.filter((_, j) => j !== i))} className="text-on-surface-variant hover:text-error"><span className="material-symbols-outlined text-sm">close</span></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <SectionTitle label="Follow-Up" />
                <input value={followUp} onChange={(e) => setFollowUp(e.target.value)} placeholder="e.g. Recheck in 2 weeks" className="w-full bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <SectionTitle label="Next Service" />
                <input value={nextRecommended} onChange={(e) => setNextRecommended(e.target.value)} placeholder="e.g. In 4-6 weeks" className="w-full bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
            </div>
            <div className="mt-4">
              <SectionTitle label="Alert Notes" badge="For future visits" />
              <textarea value={alertNotes} onChange={(e) => setAlertNotes(e.target.value)} rows={2}
                placeholder="Red flags, allergies, sensitivities, or anything future providers should know\u2026"
                className="w-full bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30 transition-all resize-none" />
            </div>
          </div>
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5">
            <SectionTitle label="Signed by" />
            <div className="grid grid-cols-2 gap-3">
              <input value={attendantName} onChange={(e) => setAttendantName(e.target.value)} placeholder="Full name" className="bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
              <input value={attendantRole} onChange={(e) => setAttendantRole(e.target.value)} placeholder="Role (e.g. Senior Groomer)" className="bg-surface-container rounded-xl px-4 py-2.5 text-sm text-on-surface placeholder-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
          {error && <div className="bg-error/10 text-error rounded-xl px-4 py-3 text-sm font-label">{error}</div>}
          <button type="submit" disabled={loading}
            className="w-full bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-full py-3.5 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? "Saving\u2026" : mode === "complete" ? "Complete Visit & File Record" : mode === "edit" ? "Save Changes" : "File Care Record"}
          </button>
        </form>
      </div>
    </div>
  );
}
