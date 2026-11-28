import { MapPinned, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DeliveryLocationMap } from "@/components/checkout/DeliveryLocationMap";
import type { ReverseGeocodedLocation } from "@/lib/reverse-geocoding";

type DeliveryLocationModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  addressInput: string;
  onAddressInputChange: (value: string) => void;
  onSearch: () => void;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
  detectedAddress?: ReverseGeocodedLocation | null;
  onPositionChange: (latitude: number, longitude: number, address?: ReverseGeocodedLocation | null) => void;
  onConfirm?: () => void;
};

export function DeliveryLocationModal({
  open,
  onOpenChange,
  addressInput,
  onAddressInputChange,
  onSearch,
  latitude,
  longitude,
  distanceKm,
  detectedAddress,
  onPositionChange,
  onConfirm,
}: DeliveryLocationModalProps) {
  const addressLabel = detectedAddress?.formatted || addressInput;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-[100] flex h-[88dvh] max-h-[88dvh] w-[95vw] max-w-[95vw] flex-col gap-3 overflow-hidden p-4 sm:h-[680px] sm:w-[90vw] sm:max-w-3xl sm:p-6 lg:h-[700px] lg:max-w-4xl">
        <DialogHeader className="shrink-0 pr-8 text-left">
          <DialogTitle className="flex items-center gap-2 text-slate-900">
            <MapPinned className="h-5 w-5 text-pink-600" />
            Marcar localização de entrega
          </DialogTitle>
          <DialogDescription>Arraste o pino rosa ou clique no mapa para ajustar a porta de entrega.</DialogDescription>
        </DialogHeader>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={addressInput}
              onChange={(event) => onAddressInputChange(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); onSearch(); } }}
              placeholder="Digite sua rua, bairro ou ponto de referência"
              className="h-10 pl-9"
              autoFocus
            />
          </div>
          <Button type="button" variant="outline" className="h-10 shrink-0 border-pink-200 text-pink-700 hover:bg-pink-50" onClick={onSearch}>
            <Search className="mr-2 h-4 w-4" /> Buscar
          </Button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800" aria-live="polite">
          <span className="min-w-0 truncate">{addressLabel || "Busque sua rua ou arraste o pino no mapa"}</span>
          {distanceKm !== null && <strong>Distância estimada: {distanceKm.toFixed(1).replace(".", ",")} km</strong>}
        </div>

        <div className="h-[230px] min-h-0 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 md:h-[420px] lg:h-[460px]">
          <DeliveryLocationMap
            latitude={latitude}
            longitude={longitude}
            className="h-full min-h-[280px] w-full"
            onPositionChange={onPositionChange}
          />
        </div>

        <DialogFooter className="shrink-0 sm:justify-between">
          <p className="hidden items-center text-xs text-slate-500 sm:flex">A localização será usada para atualizar distância e frete.</p>
          <Button type="button" className="w-full bg-pink-600 text-white hover:bg-pink-700 sm:w-auto" onClick={() => { onConfirm?.(); onOpenChange(false); }}>
            Confirmar localização
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
