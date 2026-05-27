"use client";

import { useState, useEffect } from "react";
import DashboardHeader from "../components/DashboardHeader";
import { api } from "../lib/api";

import { showToast } from "@/lib/toast";
type ServiceCategory = "grooming" | "vet" | "boarding" | "therapy" | "training";

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  grooming: "Grooming",
  vet: "Vet & Health",
  boarding: "Boarding & Daycare",
  therapy: "Therapy & Wellness",
  training: "Training & Behaviour",
};

const ICON_OPTIONS = [
  "water_drop", "content_cut", "handyman", "air", "dentistry",
  "stethoscope", "vaccines", "medical_services", "wb_sunny", "nights_stay",
  "spa", "favorite",
];

const BLANK_FORM = {
  name: "",
  category: "grooming" as ServiceCategory,
  icon: "spa",
  duration: "",
  price: "",
  description: "",
};

function ServiceForm({
  values,
  onChange,
}: {
  values: typeof BLANK_FORM;
  onChange: (patch: Partial<typeof BLANK_FORM>) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">Service Name</label>
        <input
          value={values.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="e.g. Full Bath & Silk Cut"
          className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
        />
      </div>

      <div>
        <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">Category</label>
        <div className="flex gap-2">
          {(["grooming", "vet", "boarding", "therapy", "training"] as ServiceCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => onChange({ category: cat })}
              className={`flex-1 py-2.5 rounded-xl font-label font-bold text-sm transition-all active:scale-95 ${
                values.category === cat
                  ? "bg-primary text-on-primary shadow shadow-primary/20"
                  : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">Duration</label>
          <div className="relative">
            <input
              type="number"
              value={values.duration}
              onChange={(e) => onChange({ duration: e.target.value })}
              placeholder="60"
              className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 pr-12 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-label font-bold text-on-surface-variant">min</span>
          </div>
        </div>
        <div>
          <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">Price</label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-label font-bold text-on-surface-variant">₱</span>
            <input
              type="number"
              value={values.price}
              onChange={(e) => onChange({ price: e.target.value })}
              placeholder="850"
              className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl pl-8 pr-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">Description</label>
        <textarea
          value={values.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="Describe this service…"
          rows={3}
          className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all resize-none"
        />
      </div>

      <div>
        <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">Icon</label>
        <div className="flex flex-wrap gap-2">
          {ICON_OPTIONS.map((icon) => (
            <button
              key={icon}
              onClick={() => onChange({ icon })}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-95 ${
                values.icon === icon
                  ? "bg-primary text-on-primary shadow shadow-primary/20"
                  : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
              }`}
            >
              <span className="material-symbols-outlined text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ServicesPage() {
  const [services, setServices] = useState<any[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editingService, setEditingService] = useState<any | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState(BLANK_FORM);

  useEffect(() => {
    api.get<{ services: any[] }>("/services").then(({ services: rows }) => {
      setServices(rows.map((s: any) => ({
        ...s,
        price: s.priceCentavos != null ? Math.round(s.priceCentavos / 100) : (s.price ?? 0),
        duration: s.durationMins ?? s.duration ?? 60,
        active: s.active ?? true,
        icon: s.icon ?? "spa",
        description: s.description ?? "",
      })));
    }).catch(e => { showToast((e as any)?.message || "Failed to load services"); console.error(e); });
  }, []);

  async function toggleActive(id: string) {
    const svc = services.find((s) => s.id === id);
    if (!svc) return;
    await api.patch(`/services/${id}`, { active: !svc.active }).catch(e => { showToast((e as any)?.message || "Operation failed"); console.error(e); });
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  }

  function openAdd() {
    setForm(BLANK_FORM);
    setAddOpen(true);
  }

  function openEdit(service: any) {
    setEditingService(service);
    setForm({
      name: service.name,
      category: service.category,
      icon: service.icon,
      duration: String(service.duration),
      price: String(service.price),
      description: service.description,
    });
  }

  async function handleAdd() {
    if (!form.name || !form.duration || !form.price) return;
    const body = {
      name: form.name,
      category: form.category,
      icon: form.icon,
      durationMins: Number(form.duration),
      priceCentavos: Math.round(Number(form.price) * 100),
      description: form.description,
    };
    const res = await api.post<{ service: any }>("/services", body).catch(e => { showToast((e as any)?.message || "Failed to add service"); console.error(e); });
    const created = res?.service ?? { id: `sv${Date.now()}`, ...body, price: Number(form.price), duration: Number(form.duration), active: true };
    setServices((prev) => [...prev, {
      ...created,
      price: created.priceCentavos != null ? Math.round(created.priceCentavos / 100) : Number(form.price),
      duration: created.durationMins ?? Number(form.duration),
    }]);
    setAddOpen(false);
  }

  async function handleSaveEdit() {
    if (!editingService || !form.name || !form.duration || !form.price) return;
    const body = {
      name: form.name,
      category: form.category,
      icon: form.icon,
      durationMins: Number(form.duration),
      priceCentavos: Math.round(Number(form.price) * 100),
      description: form.description,
    };
    await api.patch(`/services/${editingService.id}`, body).catch(e => { showToast((e as any)?.message || "Operation failed"); console.error(e); });
    setServices((prev) => prev.map((s) =>
      s.id === editingService.id
        ? { ...s, ...body, price: Number(form.price), duration: Number(form.duration) }
        : s
    ));
    setEditingService(null);
  }

  async function handleDelete(id: string) {
    await api.delete(`/services/${id}`).catch(e => { showToast((e as any)?.message || "Operation failed"); console.error(e); });
    setServices((prev) => prev.filter((s) => s.id !== id));
    setDeletingId(null);
  }

  const isFormOpen = addOpen || !!editingService;

  return (
    <>
      <DashboardHeader title="Services" breadcrumb="Provider Portal" onSearch={setSearchQ} />

      <main className="px-8 py-8">

        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">Service Catalogue</h2>
            <p className="text-sm text-on-surface-variant mt-1">Manage your offered services and pricing</p>
          </div>
          <button
            onClick={openAdd}
            className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-5 py-2.5 rounded-full font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Add Service
          </button>
        </div>

        {/* Category Sections */}
        {(["grooming", "vet", "boarding", "therapy", "training"] as ServiceCategory[]).map((category) => {
          const categoryServices = services.filter(
            (s) => s.category === category &&
              (!searchQ.trim() || s.name.toLowerCase().includes(searchQ.toLowerCase()) || s.description.toLowerCase().includes(searchQ.toLowerCase()))
          );
          if (categoryServices.length === 0) return null;
          return (
            <div key={category} className="mb-10">
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">
                {CATEGORY_LABELS[category]}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {categoryServices.map((service) => (
                  <div
                    key={service.id}
                    className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 flex flex-col gap-4 hover:-translate-y-0.5 transition-all duration-200 editorial-shadow"
                  >
                    {/* Card Top */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                            {service.icon}
                          </span>
                        </div>
                        <p className="font-headline font-bold text-sm text-on-surface leading-tight">{service.name}</p>
                      </div>
                      <button
                        onClick={() => toggleActive(service.id)}
                        className={`relative w-10 h-6 rounded-full transition-all flex-shrink-0 active:scale-95 ${service.active ? "bg-primary" : "bg-surface-container-highest"}`}
                        title={service.active ? "Deactivate" : "Activate"}
                      >
                        <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${service.active ? "left-5" : "left-1"}`} />
                      </button>
                    </div>

                    <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-2">{service.description}</p>

                    {/* Meta Row */}
                    <div className="flex items-center justify-between mt-auto pt-2 border-t border-outline-variant/10 gap-2">
                      <div className="flex items-center gap-1.5 text-sm font-label font-bold text-on-surface">
                        <span className="material-symbols-outlined text-on-surface-variant text-base">schedule</span>
                        {service.duration} min
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="font-headline font-bold text-sm text-primary">₱{Number(service.price).toLocaleString()}</p>
                        <button
                          onClick={() => openEdit(service)}
                          className="w-7 h-7 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center hover:bg-surface-container-high active:scale-95 transition-all"
                          title="Edit service"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                        </button>
                        {deletingId === service.id ? (
                          <div className="flex items-center gap-2 bg-error/5 border border-error/20 rounded-full pl-3 pr-1 py-1">
                            <span className="text-xs text-on-surface">Delete?</span>
                            <button
                              onClick={() => handleDelete(service.id)}
                              className="px-2.5 py-1 rounded-full bg-error text-on-error text-xs font-label font-bold active:scale-95 transition-all"
                            >
                              Delete
                            </button>
                            <button
                              onClick={() => setDeletingId(null)}
                              className="px-2.5 py-1 rounded-full text-on-surface-variant text-xs font-label font-bold hover:bg-surface-container active:scale-95 transition-all"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeletingId(service.id)}
                            className="w-7 h-7 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center hover:bg-error/10 hover:text-error active:scale-95 transition-all"
                            title="Delete service"
                          >
                            <span className="material-symbols-outlined text-sm">delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

      </main>

      {/* Add / Edit Service Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-inverse-surface/40 backdrop-blur-sm" onClick={() => { setAddOpen(false); setEditingService(null); }} />
          <div className="relative bg-surface-container-lowest rounded-3xl border border-outline-variant/10 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-7 py-6 border-b border-outline-variant/10 flex items-center justify-between">
              <h3 className="font-headline font-bold text-lg text-on-surface">
                {editingService ? "Edit Service" : "New Service"}
              </h3>
              <button
                onClick={() => { setAddOpen(false); setEditingService(null); }}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-base">close</span>
              </button>
            </div>
            <div className="px-7 py-6">
              <ServiceForm values={form} onChange={(patch) => setForm((p) => ({ ...p, ...patch }))} />
            </div>
            <div className="px-7 py-5 border-t border-outline-variant/10 flex gap-3">
              <button
                onClick={() => { setAddOpen(false); setEditingService(null); }}
                className="flex-1 border border-outline-variant/30 text-on-surface-variant rounded-full py-3 font-label font-bold text-sm hover:border-primary hover:text-primary transition-all active:scale-95"
              >
                Cancel
              </button>
              <button
                onClick={editingService ? handleSaveEdit : handleAdd}
                disabled={!form.name.trim() || !form.duration || !form.price}
                title={
                  !form.name.trim() ? "Please add a service name"
                  : !form.duration ? "Please set a duration"
                  : !form.price ? "Please set a price"
                  : undefined
                }
                className="flex-1 bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {editingService ? "Save Changes" : "Add Service"}
              </button>
            </div>
            {(!form.name.trim() || !form.duration || !form.price) && (
              <p className="mt-3 text-center text-xs text-on-surface-variant">
                {(() => {
                  const missing: string[] = [];
                  if (!form.name.trim()) missing.push("name");
                  if (!form.duration) missing.push("duration");
                  if (!form.price) missing.push("price");
                  return `Still needed: ${missing.join(", ")}`;
                })()}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
