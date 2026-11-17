import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type LocalOriginMapProps = {
  latitude: string;
  longitude: string;
  onPositionChange: (latitude: string, longitude: string) => void;
};

const markerIcon = L.divIcon({
  className: 'local-origin-marker',
  html: '<span style="display:block;width:28px;height:28px;border-radius:50% 50% 50% 0;background:#16a34a;border:3px solid #fff;box-shadow:0 2px 7px rgba(0,0,0,.35);transform:rotate(-45deg)"><i style="display:block;width:8px;height:8px;border-radius:50%;background:#fff;margin:7px"></i></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

export function LocalOriginMap({ latitude, longitude, onPositionChange }: LocalOriginMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPositionChangeRef = useRef(onPositionChange);
  onPositionChangeRef.current = onPositionChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initialLatitude = Number(latitude);
    const initialLongitude = Number(longitude);
    if (!Number.isFinite(initialLatitude) || !Number.isFinite(initialLongitude)) return;

    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView([initialLatitude, initialLongitude], 13);
    map.scrollWheelZoom.enable();
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const updatePosition = (position: L.LatLng) => {
      onPositionChangeRef.current(position.lat.toFixed(6), position.lng.toFixed(6));
    };
    const marker = L.marker([initialLatitude, initialLongitude], { icon: markerIcon, draggable: true }).addTo(map);
    marker.on('dragend', () => updatePosition(marker.getLatLng()));
    map.on('click', (event: L.LeafletMouseEvent) => {
      marker.setLatLng(event.latlng);
      updatePosition(event.latlng);
    });

    mapRef.current = map;
    markerRef.current = marker;
    window.setTimeout(() => map.invalidateSize(), 0);

  }, [latitude, longitude]);

  useEffect(() => () => {
    mapRef.current?.remove();
    mapRef.current = null;
    markerRef.current = null;
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const nextLatitude = Number(latitude);
    const nextLongitude = Number(longitude);
    if (!map || !marker || !Number.isFinite(nextLatitude) || !Number.isFinite(nextLongitude)) return;
    const current = marker.getLatLng();
    if (Math.abs(current.lat - nextLatitude) < 0.0000005 && Math.abs(current.lng - nextLongitude) < 0.0000005) return;
    marker.setLatLng([nextLatitude, nextLongitude]);
    map.panTo([nextLatitude, nextLongitude], { animate: true });
  }, [latitude, longitude]);

  return <div ref={containerRef} className="h-56 w-full rounded-xl" aria-label="Mapa interativo da origem da entrega local" />;
}
