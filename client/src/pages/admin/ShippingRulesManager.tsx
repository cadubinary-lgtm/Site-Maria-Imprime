import { useEffect, useState } from 'react';
import { trpc } from '@/lib/trpc';
import AdminLayout from '@/components/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Loader2, Calculator, Truck, Clock, Package,
  AlertCircle, Plus, Pencil, Trash2, MapPin, Store, Bike, Car, LocateFixed,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

interface QuoteResult {
  id: string | number;
  name: string;
  company: string;
  price: number;
  deliveryDays: number;
  isFixed?: boolean;
  fixedType?: string;
}

interface LocalRule {
  id: number;
  neighborhood: string;
  stateAbbr: string;
  cepStart: string;
  cepEnd: string;
  deliveryType: 'moto' | 'carro';
  price: number;
  deliveryDays: number;
  description: string | null;
  isActive: boolean;
}

const emptyForm = {
  neighborhood: '',
  stateAbbr: '',
  cepStart: '',
  cepEnd: '',
  deliveryType: 'moto' as 'moto' | 'carro',
  price: '',
  deliveryDays: '1',
  description: '',
  isActive: true,
};

const defaultDistanceBands = [
  { minKm: '0', maxKm: '5', motoPrice: '15', carPrice: '35', deliveryDays: '1' },
  { minKm: '5', maxKm: '15', motoPrice: '25', carPrice: '45', deliveryDays: '1' },
  { minKm: '15', maxKm: '30', motoPrice: '40', carPrice: '70', deliveryDays: '2' },
  { minKm: '30', maxKm: '50', motoPrice: '60', carPrice: '100', deliveryDays: '3' },
];

export function ShippingRulesManager() {
  // ── Simulador ──────────────────────────────────────────────────────────────
  const [destinationCep, setDestinationCep] = useState('');
  const [weight, setWeight] = useState('1');
  const [height, setHeight] = useState('5');
  const [width, setWidth] = useState('30');
  const [length, setLength] = useState('40');
  const [quotes, setQuotes] = useState<QuoteResult[]>([]);
  const [hasCalculated, setHasCalculated] = useState(false);

  const calculateMutation = trpc.logistics.shipping.calculate.useMutation();
  const { data: settings } = trpc.logistics.settings.get.useQuery();
  const saveDistanceSettings = trpc.logistics.settings.save.useMutation();
  const geocodeMutation = trpc.logistics.settings.geocodeOrigin.useMutation();
  const [distanceForm, setDistanceForm] = useState({
    localOriginAddress: '',
    localOriginLatitude: '',
    localOriginLongitude: '',
    localDeliveryRadiusKm: '50',
    localDistanceBands: defaultDistanceBands,
  });

  useEffect(() => {
    if (!settings) return;
    let bands = defaultDistanceBands;
    try {
      const parsed = JSON.parse(String((settings as any).localDistanceBands ?? ''));
      if (Array.isArray(parsed) && parsed.length) {
        bands = parsed.map((band: any) => ({ minKm: String(band.minKm), maxKm: String(band.maxKm), motoPrice: String(band.motoPrice), carPrice: String(band.carPrice), deliveryDays: String(band.deliveryDays) }));
      }
    } catch { /* usa os padrões */ }
    setDistanceForm({
      localOriginAddress: String((settings as any).localOriginAddress ?? ''),
      localOriginLatitude: String((settings as any).localOriginLatitude ?? ''),
      localOriginLongitude: String((settings as any).localOriginLongitude ?? ''),
      localDeliveryRadiusKm: String((settings as any).localDeliveryRadiusKm ?? 50),
      localDistanceBands: bands,
    });
  }, [settings]);

  // ── Regras de Entrega Local ────────────────────────────────────────────────
  const { data: localRules, refetch: refetchRules } = trpc.logistics.localRules.list.useQuery();
  const createRule = trpc.logistics.localRules.create.useMutation();
  const updateRule = trpc.logistics.localRules.update.useMutation();
  const deleteRule = trpc.logistics.localRules.delete.useMutation({
    onSuccess: () => {
      toast.success('Regra de entrega excluída');
      setRuleToDelete(null);
      refetchRules();
    },
    onError: (error) => toast.error(error.message || 'Erro ao excluir regra de entrega'),
  });

  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [ruleToDelete, setRuleToDelete] = useState<LocalRule | null>(null);

  const handleCalculate = async () => {
    const cep = destinationCep.replace(/\D/g, '');
    if (cep.length !== 8) { toast.error('CEP de destino inválido. Use 8 dígitos.'); return; }
    try {
      const result = await calculateMutation.mutateAsync({
        destinationCep: cep,
        weight: parseFloat(weight) || 1,
        height: parseFloat(height) || 5,
        width: parseFloat(width) || 30,
        length: parseFloat(length) || 40,
      });
      // Backend retorna { quotes, cutoffTime, isPastCutoff } ou array direto (compat)
      const rawResult = result as any;
      const quotesArray: QuoteResult[] = Array.isArray(rawResult) ? rawResult : (rawResult.quotes ?? []);
      setQuotes(quotesArray);
      setHasCalculated(true);
      if (quotesArray.length === 0) toast.warning('Nenhuma opção de frete disponível para este CEP.');
      else toast.success(`${quotesArray.length} opção(ões) de frete encontrada(s)`);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao calcular frete');
    }
  };

  const updateDistanceBand = (index: number, field: keyof typeof distanceForm.localDistanceBands[number], value: string) => {
    setDistanceForm(prev => ({
      ...prev,
      localDistanceBands: prev.localDistanceBands.map((band, bandIndex) => bandIndex === index ? { ...band, [field]: value } : band),
    }));
  };

  const geocodeOrigin = async () => {
    if (!distanceForm.localOriginAddress.trim()) { toast.error('Informe o endereço da origem.'); return; }
    try {
      const coordinates = await geocodeMutation.mutateAsync({ query: distanceForm.localOriginAddress });
      setDistanceForm(prev => ({ ...prev, localOriginLatitude: String(coordinates.latitude), localOriginLongitude: String(coordinates.longitude) }));
      toast.success('Origem localizada no mapa.');
    } catch (err: any) { toast.error(err.message || 'Não foi possível localizar a origem.'); }
  };

  const saveDistanceConfiguration = async () => {
    if (!distanceForm.localOriginAddress.trim()) { toast.error('Informe o endereço da origem.'); return; }
    if (!distanceForm.localOriginLatitude || !distanceForm.localOriginLongitude) { toast.error('Localize a origem no mapa antes de salvar.'); return; }
    try {
      await saveDistanceSettings.mutateAsync({
        localOriginAddress: distanceForm.localOriginAddress.trim(),
        localOriginLatitude: Number(distanceForm.localOriginLatitude),
        localOriginLongitude: Number(distanceForm.localOriginLongitude),
        localDeliveryRadiusKm: Number(distanceForm.localDeliveryRadiusKm) || 50,
        localDistanceBands: distanceForm.localDistanceBands.map((band) => ({ minKm: Number(band.minKm), maxKm: Number(band.maxKm), motoPrice: Number(band.motoPrice), carPrice: Number(band.carPrice), deliveryDays: Number(band.deliveryDays) })),
      });
      toast.success('Entrega por distância salva com sucesso.');
    } catch (err: any) { toast.error(err.message || 'Erro ao salvar entrega por distância.'); }
  };

  const formatCep = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 8);
    return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowDialog(true);
  };

  const openEdit = (rule: LocalRule) => {
    setEditingId(rule.id);
    setForm({
      neighborhood: rule.neighborhood,
      stateAbbr: rule.stateAbbr,
      cepStart: rule.cepStart,
      cepEnd: rule.cepEnd,
      deliveryType: rule.deliveryType,
      price: String(rule.price),
      deliveryDays: String(rule.deliveryDays),
      description: rule.description ?? '',
      isActive: rule.isActive,
    });
    setShowDialog(true);
  };

  const handleSave = async () => {
    if (!form.neighborhood.trim()) { toast.error('Informe o bairro/região'); return; }
    if (!form.stateAbbr.trim() || form.stateAbbr.length !== 2) { toast.error('Informe a UF (2 letras)'); return; }
    const cepStartClean = form.cepStart.replace(/\D/g, '');
    const cepEndClean = form.cepEnd.replace(/\D/g, '');
    if (cepStartClean.length !== 8) { toast.error('CEP Inicial deve ter 8 dígitos'); return; }
    if (cepEndClean.length !== 8) { toast.error('CEP Final deve ter 8 dígitos'); return; }
    if (cepStartClean > cepEndClean) { toast.error('CEP Inicial deve ser menor ou igual ao CEP Final'); return; }
    const price = parseFloat(form.price);
    if (isNaN(price) || price < 0) { toast.error('Informe um valor de frete válido'); return; }

    try {
      if (editingId) {
        await updateRule.mutateAsync({
          id: editingId,
          neighborhood: form.neighborhood.trim(),
          stateAbbr: form.stateAbbr.trim().toUpperCase(),
          cepStart: cepStartClean,
          cepEnd: cepEndClean,
          deliveryType: form.deliveryType,
          price,
          deliveryDays: parseInt(form.deliveryDays, 10),
          // Ao editar: envia string vazia explicitamente para limpar o campo no banco
          description: form.description.trim(),
          isActive: form.isActive,
        });
        toast.success('Regra atualizada com sucesso');
      } else {
        await createRule.mutateAsync({
          neighborhood: form.neighborhood.trim(),
          stateAbbr: form.stateAbbr.trim().toUpperCase(),
          cepStart: cepStartClean,
          cepEnd: cepEndClean,
          deliveryType: form.deliveryType,
          price,
          deliveryDays: parseInt(form.deliveryDays, 10),
          description: form.description.trim() || undefined,
          isActive: form.isActive,
        });
        toast.success('Regra criada com sucesso');
      }
      setShowDialog(false);
      refetchRules();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao salvar regra');
    }
  };

  const handleConfirmDelete = () => {
    if (ruleToDelete) deleteRule.mutate({ id: ruleToDelete.id });
  };

  const formatCurrency = (value: number | string) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value));

  const formatCepDisplay = (cep: string) =>
    cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep;

  const getQuoteIcon = (q: QuoteResult) => {
    if (q.fixedType === 'pickup') return <Store className="w-5 h-5 text-green-600" />;
    if (q.fixedType === 'local') {
      const isCarro = q.name?.toLowerCase().includes('carro');
      return isCarro
        ? <Car className="w-5 h-5 text-blue-500" />
        : <Bike className="w-5 h-5 text-orange-500" />;
    }
    return <Truck className="w-5 h-5 text-blue-500" />;
  };

  const getDeliveryTypeLabel = (type: 'moto' | 'carro') =>
    type === 'moto' ? 'Moto' : 'Carro';

  const getDeliveryTypeIcon = (type: 'moto' | 'carro') =>
    type === 'moto'
      ? <Bike className="w-4 h-4 text-orange-500" />
      : <Car className="w-4 h-4 text-blue-500" />;

  return (
    <AdminLayout>
      <div className="p-6 space-y-8 max-w-4xl">
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Calculator className="w-6 h-6 text-pink-600" aria-hidden="true" />
            Regras de Frete
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerencie bairros com entrega local (Moto ou Carro) por faixa de CEP e simule cotações via Melhor Envio.
          </p>
        </div>

        {/* ── Seção 1: Bairros com Entrega Local ──────────────────────────── */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="w-4 h-4 text-pink-600" aria-hidden="true" />
                Entrega Local — Bairros e Regiões
              </CardTitle>
              <CardDescription>
                Quando o CEP do cliente estiver dentro da faixa configurada, as opções de entrega local
                (Moto e/ou Carro) aparecerão automaticamente com o valor e prazo configurados.
                Você pode cadastrar a mesma faixa de CEP duas vezes — uma para Moto e outra para Carro.
              </CardDescription>
            </div>
            <Button size="sm" onClick={openCreate} className="bg-pink-600 hover:bg-pink-700 shrink-0">
              <Plus className="w-4 h-4 mr-1" aria-hidden="true" /> Adicionar Regra
            </Button>
          </CardHeader>
          <CardContent>
            {!localRules || localRules.length === 0 ? (
              <div className="flex flex-col items-center py-10 gap-3 text-muted-foreground">
                <MapPin className="w-10 h-10 opacity-30" />
                <p>Nenhuma regra de entrega local cadastrada ainda.</p>
                <p className="text-xs text-center max-w-xs">
                  Cadastre bairros como "Centro", "Tamoios" ou "Peró" com a faixa de CEP correspondente
                  e o valor do frete para Moto e/ou Carro.
                </p>
                <Button variant="outline" size="sm" onClick={openCreate}>
                  <Plus className="w-4 h-4 mr-1" /> Cadastrar primeira regra
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {localRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${rule.isActive ? 'bg-green-500' : 'bg-gray-300'}`} />
                      <div className="flex items-center gap-2">
                        {getDeliveryTypeIcon(rule.deliveryType)}
                        <div>
                          <p className="font-medium flex items-center gap-2">
                            {rule.neighborhood} — {rule.stateAbbr}
                            <Badge
                              variant="outline"
                              className={`text-xs ${rule.deliveryType === 'moto' ? 'border-orange-400 text-orange-600' : 'border-blue-400 text-blue-600'}`}
                            >
                              {getDeliveryTypeLabel(rule.deliveryType)}
                            </Badge>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            CEP: {formatCepDisplay(rule.cepStart)} até {formatCepDisplay(rule.cepEnd)} ·{' '}
                            {rule.deliveryDays === 0 ? 'Mesmo dia' : `${rule.deliveryDays} dia(s) útil(eis)`}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-green-600">{formatCurrency(rule.price)}</span>
                      {!rule.isActive && <Badge variant="secondary">Inativo</Badge>}
                      <Button variant="ghost" size="icon" onClick={() => openEdit(rule as LocalRule)} aria-label={`Editar regra de entrega ${rule.neighborhood}`}>
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setRuleToDelete(rule as LocalRule)} className="text-destructive hover:text-destructive" aria-label={`Excluir regra de entrega ${rule.neighborhood}`}>
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Seção 2: Entrega local por distância ─────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4 text-pink-600" />Entrega local por distância</CardTitle>
            <CardDescription>Configure a origem da loja e as faixas para calcular a rota real. As regras por faixa de CEP continuam tendo prioridade.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="space-y-2"><Label htmlFor="localOriginAddress">Endereço da origem</Label><Input id="localOriginAddress" value={distanceForm.localOriginAddress} onChange={e => setDistanceForm(prev => ({ ...prev, localOriginAddress: e.target.value }))} placeholder="Rua, número, bairro, cidade — RJ" /></div>
              <div className="flex items-end"><Button type="button" variant="outline" onClick={geocodeOrigin} disabled={geocodeMutation.isPending} className="gap-2"><LocateFixed className="h-4 w-4" />{geocodeMutation.isPending ? 'Localizando...' : 'Localizar no mapa'}</Button></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2"><Label htmlFor="localOriginLatitude">Latitude</Label><Input id="localOriginLatitude" type="number" step="0.000001" value={distanceForm.localOriginLatitude} onChange={e => setDistanceForm(prev => ({ ...prev, localOriginLatitude: e.target.value }))} placeholder="-22.889" /></div>
              <div className="space-y-2"><Label htmlFor="localOriginLongitude">Longitude</Label><Input id="localOriginLongitude" type="number" step="0.000001" value={distanceForm.localOriginLongitude} onChange={e => setDistanceForm(prev => ({ ...prev, localOriginLongitude: e.target.value }))} placeholder="-42.018" /></div>
              <div className="space-y-2"><Label htmlFor="localDeliveryRadiusKm">Raio máximo (km)</Label><Input id="localDeliveryRadiusKm" type="number" min="1" step="0.5" value={distanceForm.localDeliveryRadiusKm} onChange={e => setDistanceForm(prev => ({ ...prev, localDeliveryRadiusKm: e.target.value }))} /></div>
            </div>
            {distanceForm.localOriginLatitude && distanceForm.localOriginLongitude && (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                <iframe title="Mapa da origem da entrega local" className="h-56 w-full border-0" src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(distanceForm.localOriginLongitude) - 0.04}%2C${Number(distanceForm.localOriginLatitude) - 0.04}%2C${Number(distanceForm.localOriginLongitude) + 0.04}%2C${Number(distanceForm.localOriginLatitude) + 0.04}&layer=mapnik&marker=${distanceForm.localOriginLatitude}%2C${distanceForm.localOriginLongitude}`} />
                <p className="px-3 py-2 text-xs text-gray-500">Origem marcada no mapa. A rota é calculada pelo OSRM quando o CEP não encontrar uma regra específica.</p>
              </div>
            )}
            <div className="space-y-2">
              <div className="flex items-center justify-between"><div><p className="text-sm font-semibold">Faixas de distância</p><p className="text-xs text-muted-foreground">Valores em reais e distância em quilômetros.</p></div><Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setDistanceForm(prev => ({ ...prev, localDistanceBands: [...prev.localDistanceBands, { minKm: prev.localDistanceBands.at(-1)?.maxKm ?? '0', maxKm: '', motoPrice: '', carPrice: '', deliveryDays: '1' }] }))}><Plus className="h-3.5 w-3.5" />Adicionar faixa</Button></div>
              <div className="space-y-2">
                {distanceForm.localDistanceBands.map((band, index) => (
                  <div key={index} className="grid items-end gap-2 rounded-lg border border-gray-200 p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_0.8fr_auto]">
                    {([['minKm', 'De (km)'], ['maxKm', 'Até (km)'], ['motoPrice', 'Moto (R$)'], ['carPrice', 'Carro (R$)'], ['deliveryDays', 'Dias úteis']] as const).map(([field, label]) => <div key={field} className="space-y-1"><Label className="text-[11px]">{label}</Label><Input type="number" min="0" step={field === 'deliveryDays' ? '1' : '0.01'} value={band[field]} onChange={e => updateDistanceBand(index, field, e.target.value)} /></div>)}
                    <Button type="button" variant="ghost" size="icon" aria-label="Remover faixa" onClick={() => setDistanceForm(prev => ({ ...prev, localDistanceBands: prev.localDistanceBands.filter((_, bandIndex) => bandIndex !== index) }))}><Trash2 className="h-4 w-4 text-gray-500" /></Button>
                  </div>
                ))}
              </div>
            </div>
            <Button type="button" onClick={saveDistanceConfiguration} disabled={saveDistanceSettings.isPending} className="w-full bg-pink-600 hover:bg-pink-700">
              {saveDistanceSettings.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Salvando...</> : 'Salvar configuração de distância'}
            </Button>
          </CardContent>
        </Card>

        {/* ── Seção 3: Simulador de Frete ─────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Calculator className="w-4 h-4 text-pink-600" aria-hidden="true" />
              Simulador de Frete (Melhor Envio + Opções Fixas)
            </CardTitle>
            <CardDescription>
              CEP de origem: <strong>{settings?.originCep ? settings.originCep.replace(/(\d{5})(\d{3})/, '$1-$2') : 'Não configurado'}</strong>
              {settings?.sandbox && <Badge variant="secondary" className="ml-2">Sandbox</Badge>}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!settings?.hasToken && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Token do Melhor Envio não configurado. O simulador mostrará apenas as opções fixas (Retirada e Entrega Local).
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="destCep">CEP de Destino *</Label>
              <Input
                id="destCep"
                placeholder="00000-000"
                value={destinationCep}
                onChange={(e) => setDestinationCep(formatCep(e.target.value))}
                maxLength={9}
              />
            </div>

            <Separator />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { id: 'weight', label: 'Peso (kg)', val: weight, set: setWeight, min: '0.1', step: '0.1' },
                { id: 'height', label: 'Altura (cm)', val: height, set: setHeight, min: '1' },
                { id: 'width', label: 'Largura (cm)', val: width, set: setWidth, min: '1' },
                { id: 'length', label: 'Comprimento (cm)', val: length, set: setLength, min: '1' },
              ].map(({ id, label, val, set, min, step }) => (
                <div key={id} className="space-y-2">
                  <Label htmlFor={id}>{label}</Label>
                  <Input id={id} type="number" min={min} step={step} value={val} onChange={(e) => set(e.target.value)} />
                </div>
              ))}
            </div>

            <Button
              onClick={handleCalculate}
              disabled={calculateMutation.isPending}
              className="w-full bg-pink-600 hover:bg-pink-700"
            >
              {calculateMutation.isPending
                ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> Calculando...</>
                : <><Calculator className="w-4 h-4 mr-2" aria-hidden="true" /> Simular Frete</>}
            </Button>

            {hasCalculated && (
              <div className="space-y-3 pt-2">
                <p className="text-sm font-medium text-muted-foreground">
                  {quotes.length} opção(ões) disponível(is)
                </p>
                {quotes.length === 0 ? (
                  <div className="flex flex-col items-center py-8 gap-2 text-muted-foreground">
                    <Package className="w-8 h-8 opacity-30" />
                    <p>Nenhuma opção disponível para este CEP.</p>
                  </div>
                ) : (
                  <div className="grid gap-2">
                    {quotes.map((quote, idx) => (
                      <div key={`${quote.id}-${idx}`} className="flex items-center gap-3 p-3 border rounded-lg">
                        <div className="w-9 h-9 bg-muted rounded-full flex items-center justify-center shrink-0">
                          {getQuoteIcon(quote)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm">{quote.company}</p>
                          {quote.name?.trim() && (
                            <p className="text-xs text-muted-foreground truncate">{quote.name}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-muted-foreground text-xs shrink-0">
                          <Clock className="w-3 h-3" />
                          {quote.deliveryDays === 0 ? 'Mesmo dia' : `${quote.deliveryDays}d úteis`}
                        </div>
                        <div className="font-bold text-green-600 shrink-0">
                          {quote.price === 0 ? 'Grátis' : formatCurrency(quote.price)}
                        </div>
                        {quote.isFixed && <Badge variant="outline" className="text-xs shrink-0">Fixo</Badge>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Dialog: Criar / Editar Regra ──────────────────────────────────── */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Editar Regra de Entrega Local' : 'Nova Regra de Entrega Local'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">

            {/* Bairro + UF */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-2">
                <Label>Bairro / Região *</Label>
                <Input
                  placeholder="Ex: Centro, Tamoios, Peró"
                  value={form.neighborhood}
                  onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>UF *</Label>
                <Input
                  placeholder="RJ"
                  maxLength={2}
                  value={form.stateAbbr}
                  onChange={(e) => setForm({ ...form, stateAbbr: e.target.value.toUpperCase() })}
                />
              </div>
            </div>

            {/* Faixa de CEP */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>CEP Inicial *</Label>
                <Input
                  placeholder="28900000"
                  maxLength={9}
                  value={form.cepStart.length > 5 ? `${form.cepStart.slice(0, 5)}-${form.cepStart.slice(5)}` : form.cepStart}
                  onChange={(e) => setForm({ ...form, cepStart: e.target.value.replace(/\D/g, '').slice(0, 8) })}
                />
              </div>
              <div className="space-y-2">
                <Label>CEP Final *</Label>
                <Input
                  placeholder="28900999"
                  maxLength={9}
                  value={form.cepEnd.length > 5 ? `${form.cepEnd.slice(0, 5)}-${form.cepEnd.slice(5)}` : form.cepEnd}
                  onChange={(e) => setForm({ ...form, cepEnd: e.target.value.replace(/\D/g, '').slice(0, 8) })}
                />
              </div>
            </div>

            {/* Tipo de Entrega */}
            <div className="space-y-2">
              <Label>Tipo de Entrega *</Label>
              <Select
                value={form.deliveryType}
                onValueChange={(v: 'moto' | 'carro') => setForm({ ...form, deliveryType: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo de entrega" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="moto">
                    <span className="flex items-center gap-2">
                      <Bike className="w-4 h-4 text-orange-500" />
                      Entrega Local - Moto
                    </span>
                  </SelectItem>
                  <SelectItem value="carro">
                    <span className="flex items-center gap-2">
                      <Car className="w-4 h-4 text-blue-500" />
                      Entrega Local - Carro
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Você pode cadastrar a mesma faixa de CEP duas vezes (uma para Moto e outra para Carro)
                com valores diferentes.
              </p>
            </div>

            {/* Valor + Prazo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Valor do Frete (R$) *</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="15.00"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Prazo (dias úteis)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.deliveryDays}
                  onChange={(e) => setForm({ ...form, deliveryDays: e.target.value })}
                />
              </div>
            </div>

            {/* Descrição */}
            <div className="space-y-2">
              <Label>Descrição (exibida ao cliente)</Label>
              <Input
                placeholder={`Entrega Local - ${form.deliveryType === 'moto' ? 'Moto' : 'Carro'}`}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Se deixar em branco, usará "Entrega Local - {form.deliveryType === 'moto' ? 'Moto' : 'Carro'}" automaticamente.
              </p>
            </div>

            {/* Ativo */}
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isActive}
                onCheckedChange={(v) => setForm({ ...form, isActive: v })}
              />
              <Label>Regra ativa</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancelar</Button>
            <Button
              onClick={handleSave}
              disabled={createRule.isPending || updateRule.isPending}
              className="bg-pink-600 hover:bg-pink-700"
            >
              {(createRule.isPending || updateRule.isPending)
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : 'Salvar Regra'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={Boolean(ruleToDelete)} onOpenChange={(open) => !open && setRuleToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a regra de entrega de {ruleToDelete?.neighborhood}?</AlertDialogTitle>
            <AlertDialogDescription>Essa regra deixará de estar disponível para a faixa de CEP configurada. Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteRule.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" disabled={deleteRule.isPending} aria-busy={deleteRule.isPending} onClick={(event) => { event.preventDefault(); handleConfirmDelete(); }}>
              {deleteRule.isPending ? 'Excluindo...' : 'Excluir regra'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
