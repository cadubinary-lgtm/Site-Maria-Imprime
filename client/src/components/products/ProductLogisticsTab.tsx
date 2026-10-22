'use client';

import { useState, useEffect, useRef } from 'react';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Package } from 'lucide-react';
import { toast } from 'sonner';
import { scheduleProductPriceAutoAdvance } from '@/lib/product-price-auto-advance';

interface ProductLogisticsTabProps {
  productId: number;
}

export function ProductLogisticsTab({ productId }: ProductLogisticsTabProps) {
  const { data: product, isLoading: productLoading } = trpc.products.getById.useQuery({ id: productId });
  const { data: carriers, isLoading: carriersLoading } = trpc.logistics.carriers.list.useQuery();
  
  const [weight, setWeight] = useState('');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [length, setLength] = useState('');
  const [selectedCarriers, setSelectedCarriers] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const hasHydratedProductRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const updateProductMutation = trpc.admin.updateProduct.useMutation();

  // Sincronizar dados do produto
  useEffect(() => {
    if (product) {
      setWeight((product as any).weight?.toString() || '');
      const toMetersInput = (value: unknown) => {
        const centimeters = Number(value || 0);
        return centimeters > 0 ? (centimeters / 100).toFixed(2) : '';
      };
      setWidth(toMetersInput((product as any).width));
      setHeight(toMetersInput((product as any).height));
      setLength(toMetersInput((product as any).length));
      setSelectedCarriers((product as any).allowedCarrierIds || []);
      hasHydratedProductRef.current = true;
    }
  }, [product]);

  const handleSave = async () => {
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
        allowedCarrierIds: selectedCarriers,
      } as any);
      toast.success('Informações logísticas salvas com sucesso!');
    } catch (error) {
      toast.error('Erro ao salvar informações logísticas');
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!hasHydratedProductRef.current) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void handleSave();
    }, 900);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [weight, width, height, length, selectedCarriers]);

  const handleCarrierToggle = (carrierId: number) => {
    setSelectedCarriers((prev) =>
      prev.includes(carrierId)
        ? prev.filter((id) => id !== carrierId)
        : [...prev, carrierId]
    );
  };

  if (productLoading || carriersLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
      </div>
    );
  }

  const allCarriers = (carriers ?? []) as any[];

  return (
    <div className="space-y-6">
      {/* Dimensões */}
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
                onChange={(e) => { setWeight(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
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
                onChange={(e) => { setWidth(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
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
                onChange={(e) => { setHeight(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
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
                onChange={(e) => { setLength(e.target.value); scheduleProductPriceAutoAdvance(e.currentTarget); }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

    </div>
  );
}
