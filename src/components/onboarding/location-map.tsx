"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

/**
 * Map for placing the clinic location. Built on Leaflet and OpenStreetMap, both open source.
 * Click the map or drag the pin to set the location. Leaflet is loaded in the browser only.
 */
export default function LocationMap({
  latitude,
  longitude,
  onPin,
  focusRequest,
}: {
  latitude: number | null;
  longitude: number | null;
  onPin: (lat: number, lng: number) => void;
  /** Bump this number to re-centre the map on the current pin (after "Use my location"). */
  focusRequest: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const onPinRef = useRef(onPin);
  const startRef = useRef({ latitude, longitude });

  useEffect(() => {
    onPinRef.current = onPin;
  }, [onPin]);

  // Create the map once. Leaflet is imported here so it never runs on the server.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      leafletRef.current = L;

      const start = startRef.current;
      const hasPin = start.latitude !== null && start.longitude !== null;
      const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(
        hasPin ? [start.latitude as number, start.longitude as number] : [20, 0],
        hasPin ? 15 : 2,
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      const icon = L.divIcon({
        className: "",
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: '<span style="display:block;width:22px;height:22px;border-radius:9999px;background:#16856B;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>',
      });

      const placePin = (lat: number, lng: number) => {
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        } else {
          const marker = L.marker([lat, lng], { draggable: true, icon, keyboard: false }).addTo(map);
          marker.on("dragend", () => {
            const p = marker.getLatLng();
            onPinRef.current(p.lat, p.lng);
          });
          markerRef.current = marker;
        }
      };

      if (hasPin) placePin(start.latitude as number, start.longitude as number);
      map.on("click", (e) => {
        placePin(e.latlng.lat, e.latlng.lng);
        onPinRef.current(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Keep the marker in step with the pin when the person uses the buttons or types coordinates.
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L || latitude === null || longitude === null) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    } else {
      const icon = L.divIcon({
        className: "",
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: '<span style="display:block;width:22px;height:22px;border-radius:9999px;background:#16856B;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>',
      });
      const marker = L.marker([latitude, longitude], { draggable: true, icon, keyboard: false }).addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        onPinRef.current(p.lat, p.lng);
      });
      markerRef.current = marker;
    }
  }, [latitude, longitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || latitude === null || longitude === null || focusRequest === 0) return;
    map.setView([latitude, longitude], 16);
    // Only re-centre when a new focus is requested, not on every pin move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Map. Click to place the clinic location, or drag the pin."
      className="h-64 w-full overflow-hidden rounded-md border border-outline-variant bg-surface-container-low"
    />
  );
}
