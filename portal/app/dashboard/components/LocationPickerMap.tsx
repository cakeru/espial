"use client";

import { useEffect, useRef } from "react";

interface LocationPickerMapProps {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
}

const DEFAULT_CENTER: [number, number] = [15.4755, 120.5963];
const DEFAULT_ZOOM = 14;

const ICON_OPTIONS = {
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41] as [number, number],
  iconAnchor: [12, 41] as [number, number],
  popupAnchor: [1, -34] as [number, number],
  shadowSize: [41, 41] as [number, number],
};

export default function LocationPickerMap({ lat, lng, onChange }: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);
  const markerRef = useRef<unknown>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let isMounted = true;

    import("leaflet").then((L) => {
      if (!isMounted || !containerRef.current) return;

      const center: [number, number] = lat !== null && lng !== null ? [lat, lng] : DEFAULT_CENTER;

      const map = L.map(containerRef.current, {
        center,
        zoom: DEFAULT_ZOOM,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      const icon = L.icon(ICON_OPTIONS);

      if (lat !== null && lng !== null) {
        const marker = L.marker([lat, lng], { icon, draggable: true }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onChangeRef.current(pos.lat, pos.lng);
        });
        markerRef.current = marker;
      }

      map.on("click", (e: L.LeafletMouseEvent) => {
        const { lat: clickLat, lng: clickLng } = e.latlng;

        if (markerRef.current) {
          (markerRef.current as L.Marker).setLatLng([clickLat, clickLng]);
        } else {
          const marker = L.marker([clickLat, clickLng], { icon, draggable: true }).addTo(map);
          marker.on("dragend", () => {
            const pos = marker.getLatLng();
            onChangeRef.current(pos.lat, pos.lng);
          });
          markerRef.current = marker;
        }

        onChangeRef.current(clickLat, clickLng);
      });

      mapRef.current = map;
    });

    return () => {
      isMounted = false;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Place saved marker when lat/lng arrive after map initialization
  useEffect(() => {
    if (lat === null || lng === null || !mapRef.current || markerRef.current) return;

    import("leaflet").then((L) => {
      if (!mapRef.current || markerRef.current || lat === null || lng === null) return;
      const map = mapRef.current as L.Map;
      const icon = L.icon(ICON_OPTIONS);
      const marker = L.marker([lat, lng], { icon, draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChangeRef.current(pos.lat, pos.lng);
      });
      markerRef.current = marker;
      map.setView([lat, lng], DEFAULT_ZOOM);
    });
  }, [lat, lng]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
