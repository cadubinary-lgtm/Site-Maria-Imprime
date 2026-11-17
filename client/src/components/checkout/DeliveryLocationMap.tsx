import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { normalizeReverseGeocodedLocation, type ReverseGeocodedLocation } from "@/lib/reverse-geocoding";
import { cn } from "@/lib/utils";

type DeliveryLocationMapProps = {
  latitude: number | null;
  longitude: number | null;
  className?: string;
  onPositionChange: (latitude: number, longitude: number, address?: ReverseGeocodedLocation | null) => void;
};

const destinationIcon = L.divIcon({
  className: "delivery-destination-marker",
  html: '<span style="display:block;width:26px;height:26px;border-radius:50% 50% 50% 0;background:#e6005c;border:3px solid #fff;box-shadow:0 2px 7px rgba(0,0,0,.35);transform:rotate(-45deg)"><i style="display:block;width:7px;height:7px;border-radius:50%;background:#fff;margin:7px"></i></span>',
  iconSize: [26, 26],
  iconAnchor: [13, 26],
});

export function DeliveryLocationMap({ latitude, longitude, className, onPositionChange }: DeliveryLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const reverseGeocodeRef = useRef<((position: L.LatLng) => void) | null>(null);
  const lastReverseKeyRef = useRef<string | null>(null);
  const callbackRef = useRef(onPositionChange);
  callbackRef.current = onPositionChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current || latitude === null || longitude === null) return;
    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView([latitude, longitude], 13);
    map.scrollWheelZoom.enable();
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    const marker = L.marker([latitude, longitude], { icon: destinationIcon, draggable: true }).addTo(map);
    const reverseGeocode = async (position: L.LatLng) => {
      lastReverseKeyRef.current = `${position.lat.toFixed(6)}:${position.lng.toFixed(6)}`;
      try {
        const params = new URLSearchParams({ format: "jsonv2", lat: String(position.lat), lon: String(position.lng), zoom: "18", addressdetails: "1" });
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("reverse geocoding failed");
        const data = await response.json() as { display_name?: string; address?: Record<string, string> };
        callbackRef.current(position.lat, position.lng, normalizeReverseGeocodedLocation(data));
      } catch {
        callbackRef.current(position.lat, position.lng, null);
      }
    };
    reverseGeocodeRef.current = reverseGeocode;
    const update = (position: L.LatLng) => { void reverseGeocode(position); };
    marker.on("dragend", () => update(marker.getLatLng()));
    map.on("click", (event: L.LeafletMouseEvent) => {
      marker.setLatLng(event.latlng);
      update(event.latlng);
    });
    mapRef.current = map;
    markerRef.current = marker;
    lastReverseKeyRef.current = `${latitude.toFixed(6)}:${longitude.toFixed(6)}`;
    window.setTimeout(() => map.invalidateSize(), 0);
  }, [latitude, longitude]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || latitude === null || longitude === null) return;
    marker.setLatLng([latitude, longitude]);
    map.panTo([latitude, longitude], { animate: true });
    const reverseKey = `${latitude.toFixed(6)}:${longitude.toFixed(6)}`;
    if (lastReverseKeyRef.current !== reverseKey) {
      reverseGeocodeRef.current?.(L.latLng(latitude, longitude));
    }
  }, [latitude, longitude]);

  useEffect(() => () => {
    mapRef.current?.remove();
    mapRef.current = null;
    markerRef.current = null;
    reverseGeocodeRef.current = null;
  }, []);

  return <div ref={containerRef} className={cn("h-48 w-full overflow-hidden rounded-lg", className)} aria-label="Mapa para ajustar o ponto de entrega" />;
}
