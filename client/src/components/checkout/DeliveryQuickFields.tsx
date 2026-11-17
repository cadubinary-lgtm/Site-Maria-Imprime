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
  number: string;
  reference: string;
  onNumberChange: (value: string) => void;
  onReferenceChange: (value: string) => void;
  addressLocated: boolean;
  onUseLocation: (address: ReverseGeocodedLocation, coordinates: Coordinates) => void;
  onOpenMap: () => void;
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
  number,
  reference,
  onNumberChange,
  onReferenceChange,
  addressLocated,
  onUseLocation,
  onOpenMap,
  disabled = false,
  loading = false,
  idPrefix = "delivery",
}: DeliveryQuickFieldsProps) {
  const [isLocating, setIsLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const formattedCep = cep.replace(/\D/g, "").slice(0, 8);

  const handleUseLocation = () => {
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
          setLocationMessage(address.postcode.length === 8 ? "Localização encontrada e frete atualizado." : "Localização encontrada. Confirme o CEP ou ajuste no mapa.");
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
          className="min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleUseLocation}
          disabled={disabled || loading || isLocating}
          className="h-10 shrink-0 border-pink-200 bg-white text-pink-700 hover:bg-pink-50 sm:px-3"
        >
          {isLocating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Navigation className="mr-2 h-4 w-4" />}
          <span className="whitespace-nowrap">Usar minha localização</span>
        </Button>
      </div>

      {locationMessage && <p className="text-xs text-slate-600" role="status">{locationMessage}</p>}

      {addressLocated && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(100px,0.35fr)_minmax(0,1fr)]">
            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-number`} className="text-xs">Número</Label>
              <Input id={`${idPrefix}-number`} placeholder="Nº / S/N" value={number} onChange={(event) => onNumberChange(event.target.value)} disabled={disabled} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-reference`} className="text-xs">Ponto de referência</Label>
              <Input id={`${idPrefix}-reference`} placeholder="Ex: Próximo à padaria, casa verde" value={reference} onChange={(event) => onReferenceChange(event.target.value)} disabled={disabled} />
            </div>
          </div>
          <Button type="button" variant="ghost" onClick={onOpenMap} disabled={disabled} className="h-8 px-2 text-xs font-semibold text-pink-700 hover:bg-pink-50 hover:text-pink-800">
            <MapPin className="mr-1.5 h-3.5 w-3.5" /> Abrir mapa para marcar localização
          </Button>
        </div>
      )}
    </div>
  );
}
