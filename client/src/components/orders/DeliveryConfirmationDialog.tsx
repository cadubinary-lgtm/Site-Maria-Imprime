import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type DeliveryProtocol = {
  pickupType: "cliente" | "terceiros";
  responsibleName: string;
  cpf: string;
  relationship?: string;
  deliveredAt: string;
  deliveredBy?: string;
};

function formatCpf(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

interface DeliveryConfirmationDialogProps {
  open: boolean;
  orderLabel?: string;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (protocol: DeliveryProtocol) => void;
}

export function DeliveryConfirmationDialog({ open, orderLabel, pending, onOpenChange, onConfirm }: DeliveryConfirmationDialogProps) {
  const [pickupType, setPickupType] = useState<DeliveryProtocol["pickupType"]>("cliente");
  const [responsibleName, setResponsibleName] = useState("");
  const [cpf, setCpf] = useState("");
  const [relationship, setRelationship] = useState("");

  useEffect(() => {
    if (!open) return;
    setPickupType("cliente");
    setResponsibleName("");
    setCpf("");
    setRelationship("");
  }, [open]);

  const canConfirm = responsibleName.trim().length > 0 && cpf.replace(/\D/g, "").length >= 11 && (pickupType === "cliente" || relationship.trim().length > 0);
  const submit = () => {
    if (!canConfirm) return;
    onConfirm({
      pickupType,
      responsibleName: responsibleName.trim(),
      cpf: cpf.trim(),
      relationship: pickupType === "terceiros" ? relationship.trim() : undefined,
      deliveredAt: new Date().toISOString(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar entrega</DialogTitle>
          <DialogDescription>Preencha o protocolo obrigatório antes de liberar {orderLabel ? `o pedido ${orderLabel}` : "este pedido"}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-gray-800">Retirado por</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["cliente", "terceiros"] as const).map((value) => (
                <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${pickupType === value ? "border-pink-600 bg-pink-50 text-pink-800" : "border-gray-200 bg-gray-50 text-gray-700"}`}>
                  <input type="radio" name="pickupType" value={value} checked={pickupType === value} onChange={() => setPickupType(value)} />
                  {value === "cliente" ? "Retirado pelo Cliente" : "Retirado por Terceiros"}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block space-y-1.5 text-sm font-medium text-gray-700">Nome de quem retirou
            <Input value={responsibleName} onChange={(event) => setResponsibleName(event.target.value)} placeholder="Nome completo" autoComplete="off" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-gray-700">CPF de quem retirou
            <Input value={cpf} onChange={(event) => setCpf(formatCpf(event.target.value))} placeholder="000.000.000-00" inputMode="numeric" autoComplete="off" />
          </label>
          {pickupType === "terceiros" && <label className="block space-y-1.5 text-sm font-medium text-gray-700">Relação / Grau de parentesco
            <Input value={relationship} onChange={(event) => setRelationship(event.target.value)} placeholder="Motoboy, irmão, amigo..." autoComplete="off" />
          </label>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="button" className="bg-pink-600 text-white hover:bg-pink-700" disabled={!canConfirm || pending} onClick={submit}>{pending ? "Confirmando..." : "Confirmar Entrega"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export type { DeliveryProtocol };
