"use client";

import { useState, useEffect } from "react";

export const DEFAULT_LAT = 15.4755;
export const DEFAULT_LNG = 120.5963;

const LS_KEY = "espial_dev_location";
const EVENT = "espial:location";

/** Read saved location from localStorage, fall back to Tarlac City defaults. */
export function getDevLocation(): { lat: number; lng: number } {
  if (typeof window === "undefined") return { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
  try {
    const saved = localStorage.getItem(LS_KEY);
    if (saved) {
      const { lat, lng } = JSON.parse(saved);
      if (typeof lat === "number" && typeof lng === "number") return { lat, lng };
    }
  } catch {}
  return { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
}

/** Persist a new location and notify all useUserLocation() subscribers in the same tab. */
export function setDevLocation(lat: number, lng: number) {
  localStorage.setItem(LS_KEY, JSON.stringify({ lat, lng }));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { lat, lng } }));
}

/** React hook — initializes from localStorage on mount, re-renders whenever setDevLocation() is called. */
export function useUserLocation() {
  const [location, setLocation] = useState({ lat: DEFAULT_LAT, lng: DEFAULT_LNG });

  useEffect(() => {
    // Hydrate from localStorage on first client render
    setLocation(getDevLocation());

    function handleChange(e: Event) {
      const { lat, lng } = (e as CustomEvent<{ lat: number; lng: number }>).detail;
      setLocation({ lat, lng });
    }

    window.addEventListener(EVENT, handleChange);
    return () => window.removeEventListener(EVENT, handleChange);
  }, []);

  return location;
}
