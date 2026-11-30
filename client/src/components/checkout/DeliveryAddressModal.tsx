import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type DeliveryAddressModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  addressLabel: string;
  neighborhood: string;
  number: string;
  complement: string;
  reference: string;
  onNeighborhoodChange: (value: string) => void;
  onNumberChange: (value: string) => void;
  onComplementChange: (value: string) => void;
  onReferenceChange: (value: string) => void;
  onSave: () => void;
  onFillLater: () => void;
};

export function DeliveryAddressModal({
  open,
  onOpenChange,
  addressLabel,
  neighborhood,
  number,
  complement,
  reference,
  onNeighborhoodChange,
  onNumberChange,
  onComplementChange,
  onReferenceChange,
  onSave,
  onFillLater,
}: DeliveryAddressModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="z-[100] w-[calc(100vw-2rem)] max-w-md rounded-2xl p-5 sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-slate-900">
            <MapPin className="h-5 w-5 text-pink-600" />
            Complete o endereço de entrega
          </DialogTitle>
          <DialogDescription className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-left text-xs leading-5 text-green-800">
            {addressLabel || "Endereço localizado"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); onSave(); }}>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(92px,1fr)] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="delivery-address-neighborhood">Bairro</Label>
              <Input id="delivery-address-neighborhood" placeholder="Digite o nome do seu bairro" value={neighborhood} onChange={(event) => onNeighborhoodChange(event.target.value)} autoFocus={!neighborhood.trim()} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="delivery-address-number">Número</Label>
              <Input id="delivery-address-number" placeholder="Ex: 651 ou S/N" value={number} onChange={(event) => onNumberChange(event.target.value)} autoFocus={Boolean(neighborhood.trim())} />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="delivery-address-complement">Complemento</Label>
              <Input id="delivery-address-complement" placeholder="Ex: Apto 202, Bloco B, Casa 2" value={complement} onChange={(event) => onComplementChange(event.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="delivery-address-reference">Ponto de referência</Label>
              <Input id="delivery-address-reference" placeholder="Ex: Próximo à padaria, portão branco" value={reference} onChange={(event) => onReferenceChange(event.target.value)} />
            </div>
          </div>
          <DialogFooter className="mt-4 flex-col gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" className="text-slate-500 hover:text-slate-700" onClick={onFillLater}>Preencher depois no checkout</Button>
            <Button type="submit" className="bg-pink-600 text-white hover:bg-pink-700">Salvar endereço</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
