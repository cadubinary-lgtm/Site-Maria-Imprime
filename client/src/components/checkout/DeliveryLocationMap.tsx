import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type DeliveryLocationMapProps = {
  latitude: number | null;
  longitude: number | null;
  onPositionChange: (latitude: number, longitude: number, address?: ReverseGeocodedLocation | null) => void;
};

export type ReverseGeocodedLocation = {
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  formatted: string;
};

const destinationIcon = L.divIcon({
  className: "delivery-destination-marker",
  html: '<span style="display:block;width:26px;height:26px;border-radius:50% 50% 50% 0;background:#e6005c;border:3px solid #fff;box-shadow:0 2px 7px rgba(0,0,0,.35);transform:rotate(-45deg)"><i style="display:block;width:7px;height:7px;border-radius:50%;background:#fff;margin:7px"></i></span>',
  iconSize: [26, 26],
  iconAnchor: [13, 26],
});

export function DeliveryLocationMap({ latitude, longitude, onPositionChange }: DeliveryLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const callbackRef = useRef(onPositionChange);
  callbackRef.current = onPositionChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current || latitude === null || longitude === null) return;
    const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView([latitude, longitude], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    const marker = L.marker([latitude, longitude], { icon: destinationIcon, draggable: true }).addTo(map);
    const reverseGeocode = async (position: L.LatLng) => {
      try {
        const params = new URLSearchParams({ format: "jsonv2", lat: String(position.lat), lon: String(position.lng), zoom: "18", addressdetails: "1" });
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("reverse geocoding failed");
        const data = await response.json() as { display_name?: string; address?: Record<string, string> };
        const address = data.address ?? {};
        const street = address.road || address.pedestrian || address.highway || address.path || "";
        const number = address.house_number || "";
        const neighborhood = address.suburb || address.neighbourhood || address.village || address.hamlet || "";
        const city = address.city || address.town || address.municipality || "";
        const state = address.state_code?.replace(/^BR-/i, "") || address.state || "";
        const formatted = [street && `${street}${number ? `, ${number}` : ""}`, neighborhood, city, state].filter(Boolean).join(", ");
        callbackRef.current(position.lat, position.lng, { street, number, neighborhood, city, state, formatted: formatted || data.display_name || "" });
      } catch {
        callbackRef.current(position.lat, position.lng, null);
      }
    };
    const update = (position: L.LatLng) => { void reverseGeocode(position); };
    marker.on("dragend", () => update(marker.getLatLng()));
    map.on("click", (event: L.LeafletMouseEvent) => {
      marker.setLatLng(event.latlng);
      update(event.latlng);
    });
    mapRef.current = map;
    markerRef.current = marker;
    window.setTimeout(() => map.invalidateSize(), 0);
  }, [latitude, longitude]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || latitude === null || longitude === null) return;
    marker.setLatLng([latitude, longitude]);
    map.panTo([latitude, longitude], { animate: true });
  }, [latitude, longitude]);

  useEffect(() => () => {
    mapRef.current?.remove();
    mapRef.current = null;
    markerRef.current = null;
  }, []);

  return <div ref={containerRef} className="h-48 w-full overflow-hidden rounded-lg" aria-label="Mini-mapa para ajustar o ponto de entrega" />;
}
