"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import DashboardHeader from "../../components/DashboardHeader";
import StatusBadge from "../../components/StatusBadge";
import BookingActions from "../components/BookingActions";
import { api } from "../../lib/api";

import { showToast } from "@/lib/toast";
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("");
}

function renderMarkdown(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    // Bold: **text** or __text__
    let processed = line
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/__(.*?)__/g, '<strong>$1</strong>')
      // Italic: *text* or _text_
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/_(.*?)_/g, '<em>$1</em>');

    if (processed.trim() === "") {
      return <br key={i} />;
    }
    if (processed.match(/^\d+\.\s/)) {
      return <p key={i} className="text-sm text-on-surface leading-relaxed ml-4 list-decimal" dangerouslySetInnerHTML={{ __html: processed }} />;
    }
    if (processed.startsWith("- ") || processed.startsWith("* ")) {
      return <p key={i} className="text-sm text-on-surface leading-relaxed ml-4 flex items-start gap-2">
        <span className="text-primary mt-1.5 flex-shrink-0 w-1.5 h-1.5 rounded-full bg-primary" />
        <span dangerouslySetInnerHTML={{ __html: processed.replace(/^[-*]\s/, "") }} />
      </p>;
    }
    // Check if it's a header line (## or ###)
    const headerMatch = processed.match(/^(#{1,3})\s(.+)/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const size = level === 1 ? "text-base font-bold" : level === 2 ? "text-sm font-bold" : "text-xs font-bold";
      return <p key={i} className={`${size} text-on-surface mt-3 mb-1 uppercase tracking-widest`} dangerouslySetInnerHTML={{ __html: headerMatch[2] }} />;
    }
    return <p key={i} className="text-sm text-on-surface leading-relaxed" dangerouslySetInnerHTML={{ __html: processed }} />;
  });
}

export default function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [booking, setBooking] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    api.get<{ booking: any }>(`/bookings/${id}`).then(({ booking: b }) => {
      setBooking({
        ...b,
        date: b.scheduledDate ?? b.date,
        time: b.scheduledTime ?? b.time,
        duration: b.durationMins ?? b.duration,
        price: b.priceCentavos != null ? b.priceCentavos / 100 : (b.price ?? 0),
        service: b.serviceName ?? b.service,
      });
    }).catch(e => { showToast((e as any)?.message || "Failed to load booking"); console.error(e); }).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <>
        <DashboardHeader title="Booking" breadcrumb="Bookings" />
        <main className="px-8 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main column skeleton */}
          <div className="lg:col-span-2 space-y-4">
            <div className="h-8 w-1/2 bg-surface-container-low rounded animate-pulse" />
            <div className="h-4 w-1/3 bg-surface-container-low rounded animate-pulse" />
            <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="h-4 w-24 bg-surface-container-low rounded animate-pulse" />
                  <div className="h-4 flex-1 bg-surface-container-low rounded animate-pulse" />
                </div>
              ))}
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl h-40 animate-pulse" />
          </div>
          {/* Sidebar skeleton */}
          <div className="space-y-4">
            <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl h-48 animate-pulse" />
            <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl h-32 animate-pulse" />
          </div>
        </main>
      </>
    );
  }

  if (!booking) {
    return (
      <>
        <DashboardHeader title="Booking Not Found" breadcrumb="Bookings" />
        <main className="px-8 py-8">
          <p className="text-on-surface-variant">Booking not found.</p>
          <Link href="/dashboard/bookings" className="text-primary text-sm font-label font-bold mt-4 inline-block">← Back to Bookings</Link>
        </main>
      </>
    );
  }

  const STATUS_BANNER: Record<string, string> = {
    confirmed: "bg-tertiary-container text-on-tertiary-container",
    pending: "bg-secondary-container text-on-secondary-container",
    completed: "bg-surface-container-highest text-on-surface-variant",
    cancelled: "bg-error/10 text-error",
  };

  return (
    <>
      <DashboardHeader title={`Booking ${booking.refNumber ?? booking.id}`} breadcrumb="Bookings" />

      <main className="px-8 py-8 max-w-5xl">

        <Link href="/dashboard/bookings"
          className="inline-flex items-center gap-2 text-on-surface-variant text-sm font-label font-bold uppercase tracking-widest hover:text-on-surface transition-colors active:scale-95 mb-8"
        >
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Back to Bookings
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">

          {/* Left: Main Details */}
          <div className="space-y-5">
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow overflow-hidden">
              <div className={`px-6 py-3 text-xs font-label font-bold uppercase tracking-widest ${STATUS_BANNER[booking.status] ?? "bg-surface-container text-on-surface-variant"}`}>
                {booking.status}
              </div>
              <div className="px-6 py-5">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div>
                    <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">{booking.refNumber ?? booking.id}</p>
                    <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">{booking.service}</h2>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
                <div className="grid grid-cols-3 gap-4 mb-5">
                  <div className="bg-surface-container-low rounded-xl p-3">
                    <p className="text-xs text-on-surface-variant font-label">Date</p>
                    <p className="font-headline font-bold text-sm text-on-surface mt-0.5">{booking.date}</p>
                  </div>
                  <div className="bg-surface-container-low rounded-xl p-3">
                    <p className="text-xs text-on-surface-variant font-label">Time</p>
                    <p className="font-headline font-bold text-sm text-on-surface mt-0.5">{booking.time}</p>
                  </div>
                  <div className="bg-surface-container-low rounded-xl p-3">
                    <p className="text-xs text-on-surface-variant font-label">Duration</p>
                    <p className="font-headline font-bold text-sm text-on-surface mt-0.5">{booking.duration} min</p>
                  </div>
                </div>
                <p className="text-3xl font-headline font-extrabold text-primary">
                  ₱{booking.price.toLocaleString()}
                  <span className="text-sm font-body font-normal text-on-surface-variant ml-2">total</span>
                </p>
              </div>
            </div>

            {/* Pet */}
            {booking.petName && (
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-6 py-5">
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">Companion</p>
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 font-headline font-bold ${booking.petSpecies === "cat" ? "bg-secondary-container text-on-secondary-container" : "bg-tertiary-container text-on-tertiary-container"}`}>
                    {getInitials(booking.petName)}
                  </div>
                  <div>
                    <p className="font-headline font-bold text-on-surface">{booking.petName}</p>
                    <p className="text-sm text-on-surface-variant">{booking.petBreed} · {booking.petSpecies}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Owner Contact */}
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-6 py-5">
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">Owner Contact</p>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-on-surface-variant text-base">person</span>
                  <p className="font-label font-bold text-sm text-on-surface">{booking.ownerName}</p>
                </div>
                {booking.ownerPhone && (
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-on-surface-variant text-base">call</span>
                    <p className="text-sm text-on-surface">{booking.ownerPhone}</p>
                  </div>
                )}
                {booking.ownerEmail && (
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-on-surface-variant text-base">mail</span>
                    <p className="text-sm text-on-surface">{booking.ownerEmail}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Notes */}
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-6 py-5">
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Booking Notes</p>
              {booking.notes ? (
                <p className="text-sm text-on-surface leading-relaxed">{booking.notes}</p>
              ) : (
                <p className="text-sm text-on-surface-variant italic">No special notes for this booking.</p>
              )}
            </div>

            {/* Care Record */}
            {(booking.hasCareRecord || booking.status === "completed") && (
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-6 py-5">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Care Record</p>
                  {booking.hasCareRecord && booking.careRecord?.createdAt && (
                    <span className="text-xs text-on-surface-variant">
                      Filed {new Date(booking.careRecord.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                  )}
                </div>

                {booking.hasCareRecord && booking.careRecord ? (
                  <div className="space-y-5">
                    {/* Summary */}
                    <div>
                      <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Summary</p>
                      <p className="text-sm font-semibold text-on-surface">{booking.careRecord.summary}</p>
                    </div>

                    {/* Attendant */}
                    <div className="flex items-center gap-3 p-3 bg-surface-container-low rounded-xl">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
                      </div>
                      <div>
                        <p className="font-label font-bold text-sm text-on-surface">{booking.careRecord.attendantName}</p>
                        <p className="text-xs text-on-surface-variant">{booking.careRecord.attendantRole}</p>
                      </div>
                    </div>

                    {/* Services Performed */}
                    {booking.careRecord.servicesPerformed?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Services Performed</p>
                        <div className="flex flex-wrap gap-2">
                          {booking.careRecord.servicesPerformed.map((s: string) => (
                            <span key={s} className="px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-label font-bold">{s}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Products Used */}
                    {booking.careRecord.productsUsed?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Products Used</p>
                        <div className="flex flex-wrap gap-2">
                          {booking.careRecord.productsUsed.map((p: string) => (
                            <span key={p} className="px-3 py-1 bg-surface-container text-on-surface rounded-full text-xs font-label font-bold">{p}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Visit Notes */}
                    {booking.careRecord.notes && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Visit Notes</p>
                        <p className="text-sm text-on-surface-variant leading-relaxed italic">&ldquo;{booking.careRecord.notes}&rdquo;</p>
                      </div>
                    )}

                    {/* Next Recommended */}
                    {booking.careRecord.nextRecommended && (
                      <div className="flex items-center gap-3 p-3 bg-tertiary-container/30 rounded-xl">
                        <span className="material-symbols-outlined text-tertiary text-base flex-shrink-0">calendar_month</span>
                        <div>
                          <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Next Recommended Visit</p>
                          <p className="text-sm font-semibold text-on-surface mt-0.5">{booking.careRecord.nextRecommended}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-outline-variant/30">
                    <span className="material-symbols-outlined text-on-surface-variant/40 text-2xl">edit_note</span>
                    <p className="text-sm text-on-surface-variant italic">No care record has been filed for this visit yet.</p>
                  </div>
                )}
              </div>
            )}

            {/* Shared Care History — compact cards with modal view */}
            {booking.sharesCareRecords && booking.sharedCareRecords && booking.sharedCareRecords.length > 0 && (
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-6 py-5">
                <div className="flex items-center justify-between mb-5">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">
                    Shared Care History
                    <span className="ml-2 font-normal normal-case text-on-surface-variant/60">
                      ({booking.sharedCareRecords.length} {booking.sharedCareRecords.length === 1 ? "record" : "records"})
                    </span>
                  </p>
                </div>
                <div className="space-y-3">
                  {booking.sharedCareRecords.map((rec: any) => (
                    <div
                      key={rec.id}
                      className="group bg-surface-container-low rounded-xl px-4 py-3.5 flex items-center gap-4 cursor-pointer hover:bg-surface-container-high transition-all active:scale-[0.99]"
                      onClick={() => setSelectedRecord(rec)}
                    >
                      {/* Icon */}
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        rec.type === "vet" ? "bg-error/10 text-error" : "bg-primary/10 text-primary"
                      }`}>
                        <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>
                          {rec.type === "vet" ? "stethoscope" : "content_cut"}
                        </span>
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-label font-bold text-sm text-on-surface truncate">{rec.summary}</p>
                          {rec.type === "vet" && (
                            <span className="px-1.5 py-0.5 rounded bg-error/10 text-error text-[10px] font-label font-bold uppercase flex-shrink-0">Vet</span>
                          )}
                          {rec.alertNotes && (
                            <span className="material-symbols-outlined text-error text-sm flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-on-surface-variant">{formatDate(rec.createdAt)}</span>
                          <span className="w-1 h-1 rounded-full bg-outline-variant/30" />
                          <span className="text-xs text-on-surface-variant truncate">{rec.attendantName}</span>
                        </div>
                        {rec.servicesPerformed?.length > 0 && (
                          <div className="flex items-center gap-1.5 mt-1.5">
                            {rec.servicesPerformed.slice(0, 3).map((s: string) => (
                              <span key={s} className="px-2 py-0.5 bg-surface-container rounded-full text-[10px] font-label text-on-surface-variant truncate max-w-[100px]">
                                {s}
                              </span>
                            ))}
                            {rec.servicesPerformed.length > 3 && (
                              <span className="text-[10px] text-on-surface-variant/60 font-label">+{rec.servicesPerformed.length - 3}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* View button */}
                      <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-label font-bold">
                          View
                          <span className="material-symbols-outlined text-sm">open_in_new</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Suggestions */}
            {booking.sharesCareRecords && booking.sharedCareRecords && booking.sharedCareRecords.length > 0 && (
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-6 py-5">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">
                    AI Care Suggestions
                  </p>
                  {!aiSuggestions && (
                    <button
                      onClick={async () => {
                        setAiLoading(true);
                        setAiError(null);
                        try {
                          const res = await api.post<{ suggestions: string }>(`/bookings/${booking.id}/suggestions`);
                          setAiSuggestions(res.suggestions);
                        } catch (err: any) {
                          setAiError((err as any)?.message ?? "Failed to generate suggestions.");
                        } finally {
                          setAiLoading(false);
                        }
                      }}
                      disabled={aiLoading}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary text-xs font-label font-bold hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
                    >
                      {aiLoading ? (
                        <>
                          <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                          Analyzing…
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-sm">auto_awesome</span>
                          Generate
                        </>
                      )}
                    </button>
                  )}
                </div>

                {aiError && (
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-error/5 border border-error/20">
                    <span className="material-symbols-outlined text-error text-base">error</span>
                    <p className="text-sm text-error">{aiError}</p>
                  </div>
                )}

                {aiSuggestions && (
                  <div className="bg-secondary-container/20 rounded-xl p-5 border border-secondary-container/30">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center flex-shrink-0 mt-0.5">
                        <span className="material-symbols-outlined text-secondary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-on-surface whitespace-pre-wrap leading-relaxed [&_strong]:font-bold [&_em]:italic">{renderMarkdown(aiSuggestions)}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => { setAiSuggestions(null); setAiError(null); }}
                      className="mt-3 text-xs text-on-surface-variant font-label hover:text-on-surface transition-colors"
                    >
                      Regenerate
                    </button>
                  </div>
                )}

                {!aiSuggestions && !aiLoading && !aiError && (
                  <p className="text-sm text-on-surface-variant italic">
                    Generate AI-powered suggestions based on {booking.petName}&apos;s care history and the booked service ({booking.service}).
                  </p>
                )}
              </div>
            )}

            {/* Care Record Detail Modal */}
            {selectedRecord && (
              <div
                className="fixed inset-0 bg-inverse-surface/40 z-50 flex items-center justify-center p-4"
                onClick={() => setSelectedRecord(null)}
              >
                <div
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Modal Header */}
                  <div className="px-6 py-5 border-b border-outline-variant/10 flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        selectedRecord.type === "vet" ? "bg-error/10 text-error" : "bg-primary/10 text-primary"
                      }`}>
                        <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>
                          {selectedRecord.type === "vet" ? "stethoscope" : "content_cut"}
                        </span>
                      </div>
                      <div>
                        <p className="font-headline font-bold text-base text-on-surface">{selectedRecord.summary}</p>
                        <p className="text-xs text-on-surface-variant">{formatDate(selectedRecord.createdAt)}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedRecord(null)}
                      className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95"
                    >
                      <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
                    </button>
                  </div>

                  {/* Modal Body */}
                  <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

                    {/* Attendant */}
                    <div className="flex items-center gap-3 p-3 bg-surface-container-low rounded-xl">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
                      </div>
                      <div>
                        <p className="font-label font-bold text-sm text-on-surface">{selectedRecord.attendantName}</p>
                        <p className="text-xs text-on-surface-variant">{selectedRecord.attendantRole}</p>
                      </div>
                    </div>

                    {/* Services Performed */}
                    {selectedRecord.servicesPerformed?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Services Performed</p>
                        <div className="flex flex-wrap gap-2">
                          {selectedRecord.servicesPerformed.map((s: string) => (
                            <span key={s} className="px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-label font-bold">{s}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Products Used */}
                    {selectedRecord.productsUsed?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Products Used</p>
                        <div className="flex flex-wrap gap-2">
                          {selectedRecord.productsUsed.map((p: string) => (
                            <span key={p} className="px-3 py-1 bg-surface-container text-on-surface rounded-full text-xs font-label font-bold">{p}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Vital Signs — vet records */}
                    {selectedRecord.type === "vet" && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Vital Signs</p>
                        <div className="grid grid-cols-4 gap-2">
                          {selectedRecord.temperature && (
                            <div className="bg-surface-container-low rounded-xl p-3 text-center">
                              <p className="text-[10px] text-on-surface-variant font-label uppercase tracking-wider">Temp</p>
                              <p className="font-headline font-bold text-sm text-on-surface mt-0.5">{selectedRecord.temperature}</p>
                            </div>
                          )}
                          {selectedRecord.heartRate && (
                            <div className="bg-surface-container-low rounded-xl p-3 text-center">
                              <p className="text-[10px] text-on-surface-variant font-label uppercase tracking-wider">Heart</p>
                              <p className="font-headline font-bold text-sm text-on-surface mt-0.5">{selectedRecord.heartRate}</p>
                            </div>
                          )}
                          {selectedRecord.respiratoryRate && (
                            <div className="bg-surface-container-low rounded-xl p-3 text-center">
                              <p className="text-[10px] text-on-surface-variant font-label uppercase tracking-wider">Resp</p>
                              <p className="font-headline font-bold text-sm text-on-surface mt-0.5">{selectedRecord.respiratoryRate}</p>
                            </div>
                          )}
                          {selectedRecord.weightKg && (
                            <div className="bg-surface-container-low rounded-xl p-3 text-center">
                              <p className="text-[10px] text-on-surface-variant font-label uppercase tracking-wider">Weight</p>
                              <p className="font-headline font-bold text-sm text-on-surface mt-0.5">{selectedRecord.weightKg} kg</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Mood / Behavior */}
                    {selectedRecord.mood && (
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-on-surface-variant text-base">mood</span>
                        <span className="text-sm text-on-surface capitalize">{selectedRecord.mood}</span>
                      </div>
                    )}

                    {/* BCS (Body Condition Score) */}
                    {selectedRecord.bcs && (
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-on-surface-variant text-base">monitor_weight</span>
                        <span className="text-sm text-on-surface">BCS: <strong>{selectedRecord.bcs}</strong></span>
                      </div>
                    )}

                    {/* Health Flags */}
                    {selectedRecord.healthFlags && Object.keys(selectedRecord.healthFlags).length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Health Flags</p>
                        <div className="flex flex-wrap gap-2">
                          {Object.entries(selectedRecord.healthFlags).map(([key, val]: [string, any]) => (
                            val && (
                              <span key={key} className="px-3 py-1 bg-error/10 text-error rounded-full text-xs font-label font-bold capitalize">
                                {key.replace(/([A-Z])/g, " $1").trim()}
                              </span>
                            )
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Assessment */}
                    {selectedRecord.assessment && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Assessment</p>
                        <p className="text-sm text-on-surface leading-relaxed">{selectedRecord.assessment}</p>
                      </div>
                    )}

                    {/* Diagnosis */}
                    {selectedRecord.diagnosis && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Diagnosis</p>
                        <p className="text-sm text-on-surface leading-relaxed">{selectedRecord.diagnosis}</p>
                      </div>
                    )}

                    {/* Medications */}
                    {selectedRecord.medications?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                          Medications
                          <span className="ml-2 font-normal normal-case text-on-surface-variant/60">({selectedRecord.medications.length})</span>
                        </p>
                        <div className="space-y-2">
                          {selectedRecord.medications.map((med: any, i: number) => (
                            <div key={i} className="bg-surface-container-low rounded-xl p-3">
                              <p className="font-label font-bold text-sm text-on-surface">{med.name || med}</p>
                              {med.dosage && <p className="text-xs text-on-surface-variant mt-0.5">{med.dosage}{med.route ? ` · ${med.route}` : ""}{med.frequency ? ` · ${med.frequency}` : ""}</p>}
                              {med.notes && <p className="text-xs text-on-surface-variant mt-1 italic">{med.notes}</p>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Vaccinations */}
                    {selectedRecord.vaccinations?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                          Vaccinations
                          <span className="ml-2 font-normal normal-case text-on-surface-variant/60">({selectedRecord.vaccinations.length})</span>
                        </p>
                        <div className="space-y-2">
                          {selectedRecord.vaccinations.map((vac: any, i: number) => (
                            <div key={i} className="flex items-center gap-3 p-3 bg-surface-container-low rounded-xl">
                              <span className="material-symbols-outlined text-primary text-base flex-shrink-0">vaccines</span>
                              <div>
                                <p className="font-label font-bold text-sm text-on-surface">{vac.name || vac}</p>
                                {vac.date && <p className="text-xs text-on-surface-variant">{vac.date}{vac.nextDue ? ` · Next: ${vac.nextDue}` : ""}</p>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Diagnostic Tests */}
                    {selectedRecord.diagnosticTests?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">
                          Diagnostic Tests
                          <span className="ml-2 font-normal normal-case text-on-surface-variant/60">({selectedRecord.diagnosticTests.length})</span>
                        </p>
                        <div className="space-y-2">
                          {selectedRecord.diagnosticTests.map((test: any, i: number) => (
                            <div key={i} className="flex items-center gap-3 p-3 bg-surface-container-low rounded-xl">
                              <span className="material-symbols-outlined text-primary text-base flex-shrink-0">biotech</span>
                              <div>
                                <p className="font-label font-bold text-sm text-on-surface">{test.name || test}</p>
                                {test.result && <p className="text-xs text-on-surface-variant">Result: {test.result}</p>}
                                {test.notes && <p className="text-xs text-on-surface-variant italic">{test.notes}</p>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Product Recommendations */}
                    {selectedRecord.productRecommendations?.length > 0 && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Recommended Products</p>
                        <div className="flex flex-wrap gap-2">
                          {selectedRecord.productRecommendations.map((p: string) => (
                            <span key={p} className="px-3 py-1 bg-tertiary-container/30 text-on-tertiary-container rounded-full text-xs font-label font-bold">{p}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Alert Notes */}
                    {selectedRecord.alertNotes && (
                      <div className="flex items-start gap-3 p-4 rounded-xl bg-error/5 border border-error/20">
                        <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">warning</span>
                        <div>
                          <p className="text-xs font-label font-bold uppercase tracking-widest text-error mb-1">Alert</p>
                          <p className="text-sm text-on-surface">{selectedRecord.alertNotes}</p>
                        </div>
                      </div>
                    )}

                    {/* Visit Notes */}
                    {selectedRecord.notes && (
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Visit Notes</p>
                        <p className="text-sm text-on-surface-variant leading-relaxed italic">&ldquo;{selectedRecord.notes}&rdquo;</p>
                      </div>
                    )}

                    {/* Follow Up */}
                    {selectedRecord.followUp && (
                      <div className="flex items-center gap-3 p-3 bg-tertiary-container/30 rounded-xl">
                        <span className="material-symbols-outlined text-tertiary text-base flex-shrink-0">assignment</span>
                        <div>
                          <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Follow-Up</p>
                          <p className="text-sm font-semibold text-on-surface mt-0.5">{selectedRecord.followUp}</p>
                        </div>
                      </div>
                    )}

                    {/* Next Recommended */}
                    {selectedRecord.nextRecommended && (
                      <div className="flex items-center gap-3 p-3 bg-tertiary-container/30 rounded-xl">
                        <span className="material-symbols-outlined text-tertiary text-base flex-shrink-0">calendar_month</span>
                        <div>
                          <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Next Recommended Visit</p>
                          <p className="text-sm font-semibold text-on-surface mt-0.5">{selectedRecord.nextRecommended}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Action Panel */}
          <div className="space-y-4 lg:sticky lg:top-24 h-fit">
            {booking.staffName && (
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-5 py-5">
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">Assigned Staff</p>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <span className="font-headline font-bold text-primary text-sm">{getInitials(booking.staffName)}</span>
                  </div>
                  <div>
                    <p className="font-label font-bold text-sm text-on-surface">{booking.staffName}</p>
                    <p className="text-xs text-on-surface-variant">{booking.staffRole ?? "Groomer"}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow px-5 py-5">
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">Actions</p>
              <BookingActions
                status={booking.status}
                bookingId={booking.id}
                staffName={booking.staffName}
                staffRole={booking.staffRole}
                serviceCategory={booking.serviceCategory}
                hasCareRecord={booking.hasCareRecord}
                careRecord={booking.careRecord ?? null}
                onStatusChange={(status) => setBooking((b: any) => ({ ...b, status }))}
              />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
