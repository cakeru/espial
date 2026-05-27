"use client";

import { useEffect, useRef, useState } from "react";

export interface ShopMarker {
  position: [number, number];
  label: string;
  rating?: number;
  distance?: string;
  hours?: string;
  href?: string;
}

interface MapProps {
  center?: [number, number];
  zoom?: number;
  markers?: ShopMarker[];
  userLocation?: [number, number];
}

function buildPopupHtml(marker: ShopMarker): string {
  const stars = marker.rating
    ? "★".repeat(Math.floor(marker.rating)) + (marker.rating % 1 >= 0.5 ? "½" : "")
    : "";

  return `
    <div style="font-family: 'Be Vietnam Pro', sans-serif; min-width: 180px; padding: 4px 2px;">
      <p style="font-weight: 800; font-size: 15px; margin: 0 0 4px; color: #303330;">${marker.label}</p>
      ${marker.rating ? `<p style="margin: 0 0 4px; color: #845500; font-size: 13px; font-weight: 600;">${stars} ${marker.rating}</p>` : ""}
      ${marker.distance ? `<p style="margin: 0 0 2px; font-size: 12px; color: #5d605c;">📍 ${marker.distance} away</p>` : ""}
      ${marker.hours ? `<p style="margin: 0 0 8px; font-size: 12px; color: #5d605c;">🕐 ${marker.hours}</p>` : ""}
      ${marker.href ? `<a href="${marker.href}" style="display:inline-block; background:#914d00; color:#fff7f4; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; text-decoration: none;">View Details →</a>` : ""}
    </div>
  `;
}

/** Injects the pulsing-dot CSS once into the document head. */
function ensurePulseStyle() {
  if (typeof document === "undefined") return;
  if (document.getElementById("espial-user-dot-style")) return;
  const style = document.createElement("style");
  style.id = "espial-user-dot-style";
  style.textContent = `
    @keyframes espial-pulse {
      0%   { transform: scale(1);   opacity: 1; }
      70%  { transform: scale(2.8); opacity: 0; }
      100% { transform: scale(1);   opacity: 0; }
    }
    .espial-user-dot-wrapper {
      position: relative;
      width: 18px;
      height: 18px;
    }
    .espial-user-dot-core {
      position: absolute;
      inset: 3px;
      background: #2563eb;
      border: 2.5px solid #fff;
      border-radius: 50%;
      box-shadow: 0 1px 4px rgba(37,99,235,.5);
    }
    .espial-user-dot-ring {
      position: absolute;
      inset: 0;
      background: rgba(37,99,235,.35);
      border-radius: 50%;
      animation: espial-pulse 2s ease-out infinite;
    }
  `;
  document.head.appendChild(style);
}

export default function Map({ center = [15.4755, 120.5963], zoom = 14, markers = [], userLocation }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);
  const markersLayerRef = useRef<unknown>(null);
  const userLayerRef = useRef<unknown>(null);
  const [mapReady, setMapReady] = useState(false);

  // ── Init map once ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    ensurePulseStyle();

    let isMounted = true;

    import("leaflet").then((L) => {
      if (!isMounted || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center,
        zoom,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      markersLayerRef.current = L.layerGroup().addTo(map);
      userLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setMapReady(true);
    });

    return () => {
      isMounted = false;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
        markersLayerRef.current = null;
        userLayerRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Re-center map when center/zoom change ───────────────────────────────────
  useEffect(() => {
    if (!mapRef.current) return;
    (mapRef.current as { setView: (c: [number, number], z: number) => void }).setView(center, zoom);
  }, [center, zoom]);

  // ── Render shop markers ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!markersLayerRef.current) return;

    import("leaflet").then((L) => {
      if (!markersLayerRef.current) return;
      const lg = markersLayerRef.current as L.LayerGroup;
      lg.clearLayers();

      const icon = L.icon({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });

      markers.forEach((m) => {
        L.marker(m.position, { icon }).addTo(lg).bindPopup(buildPopupHtml(m), { maxWidth: 240 });
      });
    });
  }, [markers, mapReady]);

  // ── Render user location dot ────────────────────────────────────────────────
  useEffect(() => {
    if (!userLayerRef.current) return;

    import("leaflet").then((L) => {
      if (!userLayerRef.current) return;
      const ul = userLayerRef.current as L.LayerGroup;
      ul.clearLayers();

      const pos = userLocation ?? center;

      const dotIcon = L.divIcon({
        className: "",
        html: `<div class="espial-user-dot-wrapper"><div class="espial-user-dot-ring"></div><div class="espial-user-dot-core"></div></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      L.marker(pos, { icon: dotIcon, zIndexOffset: 1000 })
        .addTo(ul)
        .bindPopup(`<div style="font-family:'Be Vietnam Pro',sans-serif;font-weight:700;font-size:13px;">You are here</div>`, { maxWidth: 140 });
    });
  }, [userLocation, center, mapReady]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
