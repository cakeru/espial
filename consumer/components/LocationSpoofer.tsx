"use client";

import { useState } from "react";
import { useUserLocation, setDevLocation, DEFAULT_LAT, DEFAULT_LNG } from "@/lib/location";

const PRESETS = [
  { label: "Tarlac City", lat: 15.4755, lng: 120.5963 },
  { label: "Manila",      lat: 14.5995, lng: 120.9842 },
  { label: "Cebu City",   lat: 10.3157, lng: 123.8854 },
  { label: "Davao City",  lat: 7.1907,  lng: 125.4553 },
];

export default function LocationSpoofer() {
  const current = useUserLocation();
  const [open, setOpen] = useState(false);
  const [latInput, setLatInput] = useState(String(current.lat));
  const [lngInput, setLngInput] = useState(String(current.lng));

  const latVal = parseFloat(latInput);
  const lngVal = parseFloat(lngInput);
  const isValid = !isNaN(latVal) && !isNaN(lngVal) && isFinite(latVal) && isFinite(lngVal);

  function applyPreset(lat: number, lng: number) {
    setLatInput(String(lat));
    setLngInput(String(lng));
  }

  function handleApply() {
    if (!isValid) return;
    setDevLocation(latVal, lngVal);
    setOpen(false);
  }

  function handleReset() {
    setLatInput(String(DEFAULT_LAT));
    setLngInput(String(DEFAULT_LNG));
    setDevLocation(DEFAULT_LAT, DEFAULT_LNG);
    setOpen(false);
  }

  return (
    <div className="fixed bottom-20 left-6 z-[9999] flex flex-col items-start gap-2 font-sans">
      {/* Expanded panel */}
      {open && (
        <div className="bg-[#1a1a2e] text-white rounded-2xl shadow-2xl w-80 overflow-hidden border border-white/10">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400">
                DEV
              </span>
              <span className="text-sm font-bold text-white/90">Location Spoofer</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/10 transition-all text-white/50 hover:text-white"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>

          <div className="px-4 py-4 space-y-4">
            {/* Quick picks */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2">Quick picks</p>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => {
                  const isActive = latInput === String(p.lat) && lngInput === String(p.lng);
                  return (
                    <button
                      key={p.label}
                      onClick={() => applyPreset(p.lat, p.lng)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all active:scale-95 ${
                        isActive
                          ? "bg-amber-500 text-black"
                          : "bg-white/10 text-white/70 hover:bg-white/20"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lat / Lng inputs */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-1">Latitude</label>
                <input
                  type="number"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  step="0.0001"
                  className="w-full bg-white/10 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-1">Longitude</label>
                <input
                  type="number"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  step="0.0001"
                  className="w-full bg-white/10 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 transition-all"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <button
                onClick={handleApply}
                disabled={!isValid}
                className="flex-1 bg-amber-500 text-black py-2 rounded-full text-xs font-bold active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Apply
              </button>
              <button
                onClick={handleReset}
                className="flex-1 bg-white/10 text-white/70 py-2 rounded-full text-xs font-bold hover:bg-white/20 active:scale-95 transition-all"
              >
                Reset Default
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsed pill */}
      <button
        onClick={() => {
          if (!open) {
            setLatInput(String(current.lat));
            setLngInput(String(current.lng));
          }
          setOpen((v) => !v);
        }}
        className="w-10 h-10 flex items-center justify-center bg-[#1a1a2e] border border-white/10 rounded-full shadow-xl hover:bg-[#25253f] active:scale-95 transition-all"
      >
        <span className="material-symbols-outlined text-amber-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
          location_on
        </span>
      </button>
    </div>
  );
}
