import { useState } from "react";
import { MapPin, Navigation, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeReverseGeocodedLocation, type ReverseGeocodedLocation } from "@/lib/reverse-geocoding";

type Coordinates = { latitude: number; longitude: number };

type DeliveryQuickFieldsProps = {
  cep: string;
  onCepChange: (value: string) => void;
  onCepSubmit?: () => void;
  onOpenMap: () => void;
  onLocationStart?: () => void;
  onUseLocation: (address: ReverseGeocodedLocation, coordinates: Coordinates) => void;
  disabled?: boolean;
  loading?: boolean;
  idPrefix?: string;
};

async function reverseGeocode(latitude: number, longitude: number): Promise<ReverseGeocodedLocation> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Não foi possível localizar o endereço.");
  return normalizeReverseGeocodedLocation(await response.json());
}

export function DeliveryQuickFields({
  cep,
  onCepChange,
  onCepSubmit,
  onOpenMap,
  onLocationStart,
  onUseLocation,
  disabled = false,
  loading = false,
  idPrefix = "delivery",
}: DeliveryQuickFieldsProps) {
  const [isLocating, setIsLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const formattedCep = cep.replace(/\D/g, "").slice(0, 8);

  const handleUseLocation = () => {
    onLocationStart?.();
    if (!navigator.geolocation) {
      setLocationMessage("Seu navegador não oferece localização automática. Digite seu CEP acima.");
      return;
    }
    setIsLocating(true);
    setLocationMessage(null);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const coordinates = { latitude: coords.latitude, longitude: coords.longitude };
          const address = await reverseGeocode(coords.latitude, coords.longitude);
          onUseLocation(address, coordinates);
          setLocationMessage(null);
        } catch {
          setLocationMessage("Não foi possível localizar seu endereço. Digite seu CEP acima.");
        } finally {
          setIsLocating(false);
        }
      },
      (error) => {
        setIsLocating(false);
        setLocationMessage(error.code === error.PERMISSION_DENIED
          ? "Permissão de localização negada. Digite seu CEP acima."
          : "Não foi possível obter sua localização. Digite seu CEP acima.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60_000 },
    );
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-cep`}>Digite seu CEP</Label>
      <div className="space-y-2">
        <Input
          id={`${idPrefix}-cep`}
          type="text"
          inputMode="numeric"
          placeholder="00000-000"
          value={formattedCep.length > 5 ? `${formattedCep.slice(0, 5)}-${formattedCep.slice(5)}` : formattedCep}
          onChange={(event) => onCepChange(event.target.value.replace(/\D/g, "").slice(0, 8))}
          onKeyDown={(event) => { if (event.key === "Enter") onCepSubmit?.(); }}
          maxLength={9}
          disabled={disabled || loading || isLocating}
          className="min-w-0 flex-1 border-slate-200 focus-visible:border-slate-300 focus-visible:ring-1 focus-visible:ring-slate-200"
        />
        <div className="grid grid-cols-[1.45fr_1fr] gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleUseLocation}
            disabled={disabled || loading || isLocating}
            className="h-10 min-w-0 border-slate-200 bg-white px-2 text-pink-700 hover:border-slate-300 hover:bg-slate-50 sm:px-3"
          >
            {isLocating ? <Loader2 className="mr-1.5 h-4 w-4 shrink-0 animate-spin" /> : <Navigation className="mr-1.5 h-4 w-4 shrink-0" />}
            <span className="truncate text-xs sm:text-sm">Usar minha localização</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onOpenMap}
            disabled={disabled || loading || isLocating}
            aria-label="Ajustar no mapa"
            className="h-10 min-w-0 border-slate-200 bg-white px-2 text-pink-700 hover:border-slate-300 hover:bg-slate-50 sm:px-3"
          >
            <MapPin className="mr-1.5 h-4 w-4 shrink-0" />
            <span className="truncate text-xs sm:text-sm">Ajustar no mapa</span>
          </Button>
        </div>
      </div>

      {locationMessage && <p className="text-xs text-slate-600" role="status">{locationMessage}</p>}

    </div>
  );
}
