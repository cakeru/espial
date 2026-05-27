"use client";

import { useState, useMemo } from "react";

interface Props {
  records: any[];
  filter?: string;
}

const MOOD_ICONS: Record<string, { icon: string; label: string }> = {
  calm: { icon: "self_improvement", label: "Calm" },
  nervous: { icon: "psychology", label: "Nervous" },
  happy: { icon: "mood", label: "Happy" },
  playful: { icon: "stadia_controller", label: "Playful" },
  aggressive: { icon: "warning", label: "Aggressive" },
};

const HEALTH_LABELS: Record<string, string> = {
  fleasTicks: "Fleas / Ticks",
  skinCondition: "Skin / Coat",
  earCondition: "Ears",
  eyeCondition: "Eyes",
  nailCondition: "Nails / Paws",
  teethCondition: "Teeth / Mouth",
  analGlands: "Anal Glands",
  behavior: "Behavior",
};

function StatusBadge({ value, type }: { value: any; type: string }) {
  let color: string;
  if (type === "tri") {
    if (value === true) color = "bg-error/10 text-error border-error/20";
    else if (value === false) color = "bg-tertiary-container text-on-tertiary-container border-tertiary/20";
    else color = "bg-surface-container text-on-surface-variant border-outline-variant/10";
    const label = value === true ? "Found ✗" : value === false ? "✓ Clear" : "N/A";
    return <span className={`px-2 py-0.5 rounded-full text-[10px] font-label font-bold border ${color}`}>{label}</span>;
  }
  if (!value) return <span className="text-on-surface-variant text-xs italic">—</span>;
  color = "bg-surface-container text-on-surface border-outline-variant/10";
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-label font-bold border capitalize ${color}`}>{value.replace(/([A-Z])/g, " $1").trim()}</span>;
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

export default function CareRecordTimeline({ records, filter = "all" }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);

  const displayed = useMemo(
    () => (filter === "all" ? records : records.filter((r) => r.type === filter)),
    [records, filter]
  );

  function openRecord(record: any) {
    setSelected(record);
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
    setSelected(null);
  }

  const s = selected || {};

  return (
    <>
      {/* Timeline */}
      <div className="space-y-5">
        {displayed.length === 0 ? (
          <p className="text-sm text-on-surface-variant text-center py-6">
            No records found.
          </p>
        ) : (
          displayed.map((record) => (
            <button
              key={record.id}
              onClick={() => openRecord(record)}
              className="w-full flex items-start gap-4 text-left group hover:bg-surface-container rounded-xl p-3 -mx-3 transition-all active:scale-[0.99]"
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${record.type === "grooming" ? "bg-tertiary-container text-on-tertiary-container" : "bg-secondary-container text-on-secondary-container"}`}
              >
                <span
                  className="material-symbols-outlined text-sm"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {record.icon}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-on-surface group-hover:text-primary transition-colors truncate">
                    {record.type === "grooming" ? "Grooming" : "Vet Visit"} · {record.provider}
                  </p>
                  <p className="text-xs text-on-surface-variant flex-shrink-0">{record.date}</p>
                </div>
                <p className="text-xs text-on-surface-variant mt-0.5 line-clamp-1">{record.summary}</p>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant text-base flex-shrink-0 self-center group-hover:text-primary transition-colors">
                chevron_right
              </span>
            </button>
          ))
        )}
      </div>

      {/* Modal Overlay */}
      {open && selected && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={closeModal}
        >
          <div
            className="bg-surface-container-lowest rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between p-6 border-b border-outline-variant/10 sticky top-0 bg-surface-container-lowest rounded-t-2xl z-10">
              <div className="flex items-center gap-4">
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${s.type === "grooming" ? "bg-tertiary-container text-on-tertiary-container" : "bg-secondary-container text-on-secondary-container"}`}
                >
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
                    {s.icon}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] font-label font-bold uppercase tracking-[0.2em] text-primary mb-0.5">
                    {s.type === "grooming" ? "Grooming Session" : "Vet Visit"}
                  </p>
                  <h2 className="font-headline font-bold text-on-surface text-lg leading-tight">
                    {s.provider}
                  </h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">{s.date}</p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-colors active:scale-95 flex-shrink-0"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-base">close</span>
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Summary / Reason for visit */}
              {s.summary && (
                <div>
                  <SectionTitle label="Reason for Visit" />
                  <p className="text-sm text-on-surface font-medium leading-relaxed">{s.summary}</p>
                </div>
              )}

              {/* Vital Signs */}
              {(s.temperature || s.heartRate || s.respiratoryRate || s.bcs || s.weightKg) && (
                <div className="bg-surface-container-low rounded-xl p-4">
                  <SectionTitle label="Vital Signs" />
                  <div className="grid grid-cols-5 gap-2">
                    {s.temperature && (
                      <div className="text-center">
                        <p className="text-[10px] text-on-surface-variant uppercase tracking-wider">Temp</p>
                        <p className="text-lg font-headline font-extrabold text-on-surface">{s.temperature}°C</p>
                      </div>
                    )}
                    {s.heartRate && (
                      <div className="text-center">
                        <p className="text-[10px] text-on-surface-variant uppercase tracking-wider">HR</p>
                        <p className="text-lg font-headline font-extrabold text-on-surface">{s.heartRate} <span className="text-xs font-label">bpm</span></p>
                      </div>
                    )}
                    {s.respiratoryRate && (
                      <div className="text-center">
                        <p className="text-[10px] text-on-surface-variant uppercase tracking-wider">RR</p>
                        <p className="text-lg font-headline font-extrabold text-on-surface">{s.respiratoryRate} <span className="text-xs font-label">/min</span></p>
                      </div>
                    )}
                    {s.bcs && (
                      <div className="text-center">
                        <p className="text-[10px] text-on-surface-variant uppercase tracking-wider">BCS</p>
                        <p className="text-lg font-headline font-extrabold text-on-surface">{s.bcs}<span className="text-xs font-label">/9</span></p>
                      </div>
                    )}
                    {s.weightKg && (
                      <div className="text-center">
                        <p className="text-[10px] text-on-surface-variant uppercase tracking-wider">Weight</p>
                        <p className="text-lg font-headline font-extrabold text-on-surface">{s.weightKg} <span className="text-xs font-label">kg</span></p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Mood */}
              {s.mood && MOOD_ICONS[s.mood] && (
                <div>
                  <SectionTitle label="Mood / Temperament" />
                  <div className="inline-flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-2">
                    <span className="material-symbols-outlined text-primary text-base">{MOOD_ICONS[s.mood].icon}</span>
                    <span className="text-sm font-label font-bold text-on-surface">{MOOD_ICONS[s.mood].label}</span>
                  </div>
                </div>
              )}

              {/* Health Flags */}
              {s.healthFlags && Object.keys(s.healthFlags).length > 0 && (
                <div>
                  <SectionTitle label="Body Systems Assessment" />
                  <div className="space-y-1.5">
                    {Object.entries(HEALTH_LABELS).map(([key, label]) => {
                      const val = s.healthFlags?.[key];
                      if (val === undefined || val === null) return null;
                      const isTri = key === "fleasTicks";
                      return (
                        <div key={key} className="flex items-center justify-between bg-surface-container-low rounded-lg px-4 py-2">
                          <span className="text-xs font-label font-semibold text-on-surface">{label}</span>
                          <StatusBadge value={val} type={isTri ? "tri" : "text"} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Notes / Observations */}
              {s.notes && (
                <div>
                  <SectionTitle label={s.type === "grooming" ? "Groomer Notes" : "Observations"} />
                  <div className="bg-surface-container-low rounded-xl p-4 border-l-4 border-primary/30">
                    <p className="text-sm text-on-surface-variant leading-relaxed italic">&ldquo;{s.notes}&rdquo;</p>
                  </div>
                </div>
              )}

              {/* Attendant */}
              {s.attendant?.name && s.attendant.name !== "—" && (
                <div>
                  <SectionTitle label={s.type === "grooming" ? "Groomer" : "Attending Vet"} />
                  <div className="flex items-center gap-3 bg-surface-container-low rounded-xl p-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                        {s.type === "grooming" ? "content_cut" : "stethoscope"}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-on-surface text-sm">{s.attendant.name}</p>
                      <p className="text-xs text-on-surface-variant">{s.attendant.role}</p>
                    </div>
                    {s.attendant.rating && (
                      <div className="flex items-center gap-1">
                        {Array.from({ length: s.attendant.rating }).map((_, i) => (
                          <span key={i} className="material-symbols-outlined text-tertiary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Services Performed */}
              {s.services?.length > 0 && (
                <div>
                  <SectionTitle label="Services Performed" />
                  <ul className="space-y-2">
                    {s.services.map((service: string) => (
                      <li key={service} className="flex items-center gap-3 text-sm text-on-surface">
                        <span className="material-symbols-outlined text-tertiary text-base flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        {service}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Products Used */}
              {s.products?.length > 0 && (
                <div>
                  <SectionTitle label="Products Used" />
                  <div className="flex flex-wrap gap-2">
                    {s.products.map((product: string) => (
                      <span key={product} className="bg-surface-container rounded-full px-3 py-1.5 text-xs font-label font-bold text-on-surface">{product}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Product Recommendations */}
              {s.productRecommendations?.length > 0 && (
                <div>
                  <SectionTitle label="Product Recommendations" badge="Buy" />
                  <div className="flex flex-wrap gap-2">
                    {s.productRecommendations.map((r: string) => (
                      <span key={r} className="flex items-center gap-1 px-3 py-1.5 bg-tertiary/10 text-tertiary rounded-full text-xs font-label font-bold">
                        <span className="material-symbols-outlined text-xs">recommend</span> {r}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Assessment (vet) */}
              {s.assessment && (
                <div>
                  <SectionTitle label="Assessment" />
                  <div className="bg-surface-container-low rounded-xl p-4 border-l-4 border-secondary/30">
                    <p className="text-sm text-on-surface-variant leading-relaxed">{s.assessment}</p>
                    {s.diagnosis && (
                      <div className="mt-3 pt-3 border-t border-outline-variant/10">
                        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-on-surface-variant mb-1">Diagnosis</p>
                        <p className="text-sm font-semibold text-on-surface">{s.diagnosis}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Medications (vet) */}
              {s.medications?.length > 0 && (
                <div>
                  <SectionTitle label="Medications" badge="Prescribed" />
                  <div className="space-y-2">
                    {s.medications.map((m: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 bg-surface-container-low rounded-xl px-4 py-3">
                        <span className="material-symbols-outlined text-tertiary text-base">medication</span>
                        <span className="text-sm font-label font-bold text-on-surface">{m.name}</span>
                        {m.dosage && <span className="text-xs text-on-surface-variant">{m.dosage}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Vaccinations (vet) */}
              {s.vaccinations?.length > 0 && (
                <div>
                  <SectionTitle label="Vaccinations" />
                  <div className="space-y-2">
                    {s.vaccinations.map((v: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 bg-surface-container-low rounded-xl px-4 py-3">
                        <span className="material-symbols-outlined text-tertiary text-base">vaccines</span>
                        <div>
                          <p className="text-sm font-label font-bold text-on-surface">{v.name}</p>
                          {v.date && <p className="text-xs text-on-surface-variant">Given {v.date}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Follow-up & Next */}
              {(s.followUp || s.nextRecommended) && (
                <div className="grid grid-cols-2 gap-4">
                  {s.followUp && (
                    <div className="flex items-start gap-3 bg-primary/5 border border-primary/15 rounded-xl p-4">
                      <span className="material-symbols-outlined text-primary flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>event_available</span>
                      <div>
                        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-primary mb-0.5">Follow-Up</p>
                        <p className="text-sm text-on-surface font-semibold">{s.followUp}</p>
                      </div>
                    </div>
                  )}
                  {s.nextRecommended && (
                    <div className="flex items-start gap-3 bg-tertiary/5 border border-tertiary/15 rounded-xl p-4">
                      <span className="material-symbols-outlined text-tertiary flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>calendar_month</span>
                      <div>
                        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-tertiary mb-0.5">Next Service</p>
                        <p className="text-sm text-on-surface font-semibold">{s.nextRecommended}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Alert Notes */}
              {s.alertNotes && (
                <div className="bg-error/5 border border-error/20 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="material-symbols-outlined text-error text-base" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
                    <p className="text-[10px] font-label font-bold uppercase tracking-wider text-error">Alert Notes</p>
                  </div>
                  <p className="text-sm text-on-surface-variant leading-relaxed">{s.alertNotes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
