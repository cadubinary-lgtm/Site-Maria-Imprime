'use client';

import { useState, useEffect, useRef } from 'react';
import { trpc } from '@/lib/trpc';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Package } from 'lucide-react';
import { toast } from 'sonner';
import { scheduleProductPriceAutoAdvance } from '@/lib/product-price-auto-advance';
import { createProductLogisticsSignature, shouldAutoSaveProductLogistics } from '@/lib/product-logistics-autosave';

interface ProductLogisticsTabProps {
  productId: number;
}

export function ProductLogisticsTab({ productId }: ProductLogisticsTabProps) {
  const { data: product, isLoading: productLoading } = trpc.products.getById.useQuery({ id: productId });
  const { isLoading: carriersLoading } = trpc.logistics.carriers.list.useQuery();
  const utils = trpc.useUtils();

  const [weight, setWeight] = useState('');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [length, setLength] = useState('');
  const [allowMotoExpress, setAllowMotoExpress] = useState(true);
  const [motoMaxWeightKg, setMotoMaxWeightKg] = useState('10');
  const [motoMaxWidthM, setMotoMaxWidthM] = useState('1.00');
  const [motoMaxHeightM, setMotoMaxHeightM] = useState('1.00');
  const [motoMaxLengthM, setMotoMaxLengthM] = useState('1.00');
  const [motoMaxCartItems, setMotoMaxCartItems] = useState('1');
  const [carMaxWeightKg, setCarMaxWeightKg] = useState('0');
  const [selectedCarriers, setSelectedCarriers] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const hydratedProductIdRef = useRef<number | null>(null);
  const hasUserEditedRef = useRef(false);
  const savedSignatureRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const calculationType = (product as any)?.calculationType as string | undefined;
  const isMeasureBased = calculationType === 'm2' || calculationType === 'metro_linear';

  const updateProductMutation = trpc.admin.updateProduct.useMutation();

  // Carregar dados não é uma edição. Refetches não devem sobrescrever o rascunho.
  useEffect(() => {
    if (!product || product.id !== productId || hydratedProductIdRef.current === productId) return;
    const toMetersInput = (value: unknown) => {
      const centimeters = Number(value || 0);
      return centimeters > 0 ? (centimeters / 100).toFixed(2) : '';
    };
    const initialDraft = {
      weight: (product as any).weight?.toString() || '',
      width: toMetersInput((product as any).width),
      height: toMetersInput((product as any).height),
      length: toMetersInput((product as any).length),
      selectedCarriers: (product as any).allowedCarrierIds || [],
      allowMotoExpress: (product as any).allowMotoExpress !== false,
      motoMaxWeightKg: String((product as any).motoMaxWeightKg ?? 10),
      motoMaxWidthM: Number((product as any).motoMaxWidthM ?? 1).toFixed(2),
      motoMaxHeightM: Number((product as any).motoMaxHeightM ?? 1).toFixed(2),
      motoMaxLengthM: Number((product as any).motoMaxLengthM ?? 1).toFixed(2),
      motoMaxCartItems: String((product as any).motoMaxCartItems ?? 1),
      carMaxWeightKg: String((product as any).carMaxWeightKg ?? 0),
    };
    hasUserEditedRef.current = false;
    savedSignatureRef.current = createProductLogisticsSignature(initialDraft);
    hydratedProductIdRef.current = productId;
    setWeight(initialDraft.weight);
    setWidth(initialDraft.width);
    setHeight(initialDraft.height);
    setLength(initialDraft.length);
    setSelectedCarriers(initialDraft.selectedCarriers);
    setAllowMotoExpress(initialDraft.allowMotoExpress);
    setMotoMaxWeightKg(initialDraft.motoMaxWeightKg);
    setMotoMaxWidthM(initialDraft.motoMaxWidthM);
    setMotoMaxHeightM(initialDraft.motoMaxHeightM);
    setMotoMaxLengthM(initialDraft.motoMaxLengthM);
    setMotoMaxCartItems(initialDraft.motoMaxCartItems);
    setCarMaxWeightKg(initialDraft.carMaxWeightKg);
  }, [product, productId]);

  const handleSave = async () => {
    const draft = { weight, width, height, length, selectedCarriers, allowMotoExpress, motoMaxWeightKg, motoMaxWidthM, motoMaxHeightM, motoMaxLengthM, motoMaxCartItems, carMaxWeightKg };
    if (!product || product.id !== productId || hydratedProductIdRef.current !== productId || isSaving ||
      !shouldAutoSaveProductLogistics(hasUserEditedRef.current, savedSignatureRef.current, draft)) return;
    const submittedSignature = createProductLogisticsSignature(draft);
    setIsSaving(true);
    try {
      await updateProductMutation.mutateAsync({
        id: productId,
        // Campos obrigatórios do router (preservar valores atuais)
        name: (product as any)?.name ?? '',
        price: (product as any)?.price?.toString() ?? '0',
        segment: (product as any)?.segment ?? '',
        // Campos de logística
        weight: weight ? parseFloat(weight) : undefined,
        // A interface usa metros; o banco e o cálculo de frete continuam em centímetros.
        logisticsWidth: width ? parseFloat(width) * 100 : undefined,
        logisticsHeight: height ? parseFloat(height) * 100 : undefined,
        logisticsLength: length ? parseFloat(length) * 100 : undefined,
        allowMotoExpress,
        motoMaxWeightKg: Number(motoMaxWeightKg),
        motoMaxWidthM: Number(motoMaxWidthM),
        motoMaxHeightM: Number(motoMaxHeightM),
        motoMaxLengthM: Number(motoMaxLengthM),
        motoMaxCartItems: Number(motoMaxCartItems),
        carMaxWeightKg: Number(carMaxWeightKg) || 0,
        allowedCarrierIds: selectedCarriers,
      } as any);
      if (hydratedProductIdRef.current === productId) {
        savedSignatureRef.current = submittedSignature;
      }
      // Invalidar não deve disparar outra gravação nem substituir edições em andamento.
      void utils.products.getById.invalidate({ id: productId });
      toast.success('Informações logísticas salvas com sucesso!', {
        id: `product-logistics-saved-${productId}`,
        duration: 3500,
      });
    } catch (error) {
      // Evitar retry em loop; a próxima edição do usuário permite tentar novamente.
      hasUserEditedRef.current = false;
      toast.error('Erro ao salvar informações logísticas', { id: `product-logistics-error-${productId}` });
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    const draft = { weight, width, height, length, selectedCarriers, allowMotoExpress, motoMaxWeightKg, motoMaxWidthM, motoMaxHeightM, motoMaxLengthM, motoMaxCartItems, carMaxWeightKg };
    if (hydratedProductIdRef.current !== productId || isSaving ||
      !shouldAutoSaveProductLogistics(hasUserEditedRef.current, savedSignatureRef.current, draft)) return;
    saveTimerRef.current = window.setTimeout(() => {
      void handleSave();
    }, 900);
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, [weight, width, height, length, selectedCarriers, allowMotoExpress, motoMaxWeightKg, motoMaxWidthM, motoMaxHeightM, motoMaxLengthM, motoMaxCartItems, carMaxWeightKg, productId, isSaving]);

  if (productLoading || carriersLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            Dimensões e Peso
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="weight">Peso (kg)</Label>
              <Input
                id="weight"
                type="number"
                step="0.01"
                placeholder="Ex: 0.5"
                value={weight}
                onChange={(e) => { hasUserEditedRef.current = true; setWeight(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
              />
            </div>
            <div>
              <Label htmlFor="width">Largura (m)</Label>
              <Input
                id="width"
                type="number"
                step="0.01"
                placeholder="Ex: 0,20"
                value={width}
                onChange={(e) => { hasUserEditedRef.current = true; setWidth(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="height">Altura (m)</Label>
              <Input
                id="height"
                type="number"
                step="0.01"
                placeholder="Ex: 0,30"
                value={height}
                onChange={(e) => { hasUserEditedRef.current = true; setHeight(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
              />
            </div>
            <div>
              <Label htmlFor="length">Comprimento (m)</Label>
              <Input
                id="length"
                type="number"
                step="0.01"
                placeholder="Ex: 1,00"
                value={length}
                onChange={(e) => { hasUserEditedRef.current = true; setLength(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
              />
            </div>
          </div>
          <div className="border-t border-gray-100 pt-4">
            <p className="text-sm font-medium text-gray-700">Regras de Entrega Local (Moto e Carro)</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
              <Label htmlFor="local-delivery-mode" className="shrink-0">Modalidade de Entrega Local</Label>
              <Select
                value={allowMotoExpress ? 'moto-carro' : 'somente-carro'}
                onValueChange={(value) => { hasUserEditedRef.current = true; setAllowMotoExpress(value === 'moto-carro'); }}
              >
                <SelectTrigger id="local-delivery-mode" className="w-full sm:w-[280px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="moto-carro">Permitir Moto e Carro</SelectItem>
                  <SelectItem value="somente-carro">Somente Carro (Restringir Moto)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500 sm:ml-auto">Use Somente Carro para produtos grandes ou frágeis.</p>
            </div>
            {allowMotoExpress && (
              <div className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-5">
                {[
                  ['Peso Máximo Moto (kg)', motoMaxWeightKg, setMotoMaxWeightKg, '0.01', 'moto-max-weight'],
                  ['Peso Máximo Carro (kg)', carMaxWeightKg, setCarMaxWeightKg, '0.01', 'car-max-weight'],
                  ...(isMeasureBased ? [
                    ['Largura Máxima Moto (m)', motoMaxWidthM, setMotoMaxWidthM, '0.01', 'moto-max-width'],
                    ['Altura Máxima Moto (m)', motoMaxHeightM, setMotoMaxHeightM, '0.01', 'moto-max-height'],
                  ] : []),
                  ['Máx. de Itens no Carrinho', motoMaxCartItems, setMotoMaxCartItems, '1', 'moto-max-cart-items'],
                ].map(([label, value, setter, step, id]) => (
                  <div key={id as string}>
                    <Label htmlFor={id as string}>{label as string}</Label>
                    <Input
                      id={id as string}
                      type="number"
                      min="0"
                      step={(id === 'moto-max-cart-items' ? '1' : step) as string}
                      value={value as string}
                      onChange={(e) => { hasUserEditedRef.current = true; (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value); }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
