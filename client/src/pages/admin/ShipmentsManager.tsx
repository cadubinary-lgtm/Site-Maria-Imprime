import { useState } from 'react';
import { trpc } from '@/lib/trpc';
import { formatCpfCnpj, formatCep, formatPhone } from '@/lib/inputMasks';
import AdminLayout from '@/components/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import {
  Loader2, Package, Truck, Tag, CreditCard, ExternalLink,
  AlertCircle, CheckCircle, RefreshCw, Plus, ClipboardList, ArrowRight, Trash2
} from 'lucide-react';

const STATUS_LABELS: Record<string, { label: string; color: string; icon?: string }> = {
  pending:   { label: 'Pendente',                      color: 'bg-yellow-100 text-yellow-700' },
  cart:      { label: 'No Carrinho ME',                color: 'bg-blue-100 text-blue-700' },
  paid:      { label: 'Emitido / Pronto para Postagem', color: 'bg-green-100 text-green-700' },
  posted:    { label: 'Postado',                       color: 'bg-teal-100 text-teal-700' },
  delivered: { label: 'Entregue',                      color: 'bg-emerald-100 text-emerald-700' },
  cancelled: { label: 'Cancelado',                     color: 'bg-red-100 text-red-700' },
  error:     { label: 'Erro',                          color: 'bg-red-100 text-red-700' },
};

const EMPTY_FORM = {
  orderId: '',
  serviceId: '',
  serviceName: '',
  companyName: '',
  recipientName: '',
  recipientDocument: '',
  recipientEmail: '',
  recipientPhone: '',
  recipientAddress: '',
  recipientNumber: '',
  recipientComplement: '',
  recipientReference: '',
  recipientDistrict: '',
  recipientCity: '',
  recipientStateAbbr: '',
  recipientCep: '',
  weight: '1',
  height: '5',
  width: '30',
  length: '40',
  insuranceValue: '0',
  price: '0',
};

export function ShipmentsManager() {
  const { adminUser } = useAdminAuth();
  const isSuperAdmin = adminUser?.role === 'superadmin';
  const { data: shipments, isLoading, refetch } = trpc.logistics.shipments.list.useQuery({ page: 1, pageSize: 50 });
  const { data: pendingOrders, isLoading: loadingPending, refetch: refetchPending } = trpc.logistics.shipments.listPendingOrders.useQuery();
  const addToCartMutation = trpc.logistics.shipments.create.useMutation();
  const checkoutMutation = trpc.logistics.shipments.checkout.useMutation();
  const deleteShipmentMutation = trpc.logistics.shipments.delete.useMutation();

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addForm, setAddForm] = useState(EMPTY_FORM);
  const [shipmentToDelete, setShipmentToDelete] = useState<any | null>(null);

  const { data: settings } = trpc.logistics.settings.get.useQuery();

  const setField = (field: keyof typeof addForm) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = field === 'recipientDocument' ? formatCpfCnpj(e.target.value) : field === 'recipientPhone' ? formatPhone(e.target.value) : field === 'recipientCep' ? formatCep(e.target.value) : e.target.value;
    setAddForm(prev => ({ ...prev, [field]: value }));
  };

  // Pré-preenche o formulário com dados do pedido selecionado
  const handleSelectOrder = (order: any) => {
    // Valor declarado = total do pedido (sem frete), mínimo R$ 1,00
    const declaredValue = Math.max(
      parseFloat(order.totalPrice || '0') - parseFloat(order.shippingPrice || '0'),
      1
    ).toFixed(2);
    const shippingServiceId = String(order.shippingMethod ?? '').trim();
    const isNumericServiceId = /^\d+$/.test(shippingServiceId);
    const [shippingCompanyName = '', shippingServiceName = ''] = String(order.shippingLabel ?? '')
      .split('—')
      .map((value) => value.trim());
    setAddForm({
      ...EMPTY_FORM,
      orderId: String(order.id),
      // A cotação escolhida no checkout já registra o ID de serviço retornado pelo Melhor Envio.
      serviceId: isNumericServiceId ? shippingServiceId : '',
      serviceName: shippingServiceName || String(order.shippingLabel ?? ''),
      companyName: shippingCompanyName,
      price: String(order.shippingPrice ?? '0'),
      // Dados do destinatário
      recipientName: order.deliveryFullName || order.guestName || '',
      recipientPhone: order.resolvedPhone || order.deliveryPhone || '',
      // E-mail: usa o campo resolvido (cliente com conta > convidado)
      recipientEmail: order.resolvedEmail || '',
      // CPF/CNPJ: usa o campo resolvido (só disponível para clientes com conta)
      recipientDocument: order.resolvedDocument || '',
      // Endereço
      recipientAddress: order.deliveryStreet || '',
      recipientNumber: order.deliveryNumber || '',
      recipientComplement: order.deliveryComplement || '',
      recipientReference: order.deliveryReference || '',
      recipientDistrict: order.deliveryNeighborhood || '',
      recipientCity: order.deliveryCity || '',
      recipientStateAbbr: order.deliveryState || '',
      recipientCep: (order.deliveryZipCode || order.shippingZipCode || '').replace(/\D/g, ''),
      // Valor declarado automático = valor dos produtos do pedido
      insuranceValue: declaredValue,
    });
    setShowAddDialog(true);
  };

  const handleAddToCart = async () => {
    if (!addForm.orderId) {
      toast.error('ID do Pedido é obrigatório');
      return;
    }
    if (!addForm.serviceId) {
      toast.error('O ID do serviço escolhido no checkout não foi identificado. Selecione uma cotação válida antes de gerar a etiqueta.');
      return;
    }
    try {
      await addToCartMutation.mutateAsync({
        orderId: parseInt(addForm.orderId),
        serviceId: parseInt(addForm.serviceId),
        serviceName: addForm.serviceName,
        companyName: addForm.companyName,
        price: parseFloat(addForm.price || '0'),
        recipientName: addForm.recipientName,
        recipientDocument: addForm.recipientDocument,
        recipientEmail: addForm.recipientEmail,
        recipientPhone: addForm.recipientPhone,
        recipientAddress: addForm.recipientAddress,
        recipientNumber: addForm.recipientNumber,
        recipientComplement: addForm.recipientComplement,
        recipientDistrict: addForm.recipientDistrict,
        recipientCity: addForm.recipientCity,
        recipientStateAbbr: addForm.recipientStateAbbr,
        recipientCep: addForm.recipientCep.replace(/\D/g, ''),
        // products omitido: o backend busca automaticamente da tabela orderItems
        weight: parseFloat(addForm.weight),
        height: parseFloat(addForm.height),
        width: parseFloat(addForm.width),
        length: parseFloat(addForm.length),
        insuranceValue: parseFloat(addForm.insuranceValue),
      });
      toast.success('Adicionado ao carrinho do Melhor Envio!');
      setShowAddDialog(false);
      refetch();
      refetchPending();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao adicionar ao carrinho');
    }
  };

  const handleCheckout = async (shipmentId: number) => {
    try {
      const result = await checkoutMutation.mutateAsync({ shipmentId });
      if (result.labelUrl) {
        toast.success('✅ Etiqueta emitida! Abrindo PDF em nova aba...');
        window.open(result.labelUrl, '_blank', 'noopener,noreferrer');
      } else {
        toast.success('Pagamento aprovado! A etiqueta será gerada em instantes. Clique em "Imprimir Etiqueta" para baixar.');
      }
      if (result.trackingCode) {
        toast.info(`Código de rastreio: ${result.trackingCode}`);
      }
      refetch();
    } catch (err: any) {
      const msg = err.message || 'Erro ao emitir etiqueta';
      toast.error(msg);
    }
  };

  const handleRefreshAll = () => {
    refetch();
    refetchPending();
  };

  const handleDeleteShipment = async () => {
    if (!shipmentToDelete) return;
    try {
      await deleteShipmentMutation.mutateAsync({ id: shipmentToDelete.id, confirmed: true });
      toast.success('Expedição interna excluída com sucesso.');
      setShipmentToDelete(null);
      await refetch();
      await refetchPending();
    } catch (err: any) {
      toast.error(err.message || 'Não foi possível excluir a expedição.');
    }
  };

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Package className="w-6 h-6 text-pink-600" aria-hidden="true" />
              Expedição
            </h1>
            <p className="text-muted-foreground mt-1">
              Gerencie envios e emita etiquetas via Melhor Envio API v2.
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={handleRefreshAll} size="sm" className="border-pink-200 text-pink-700 hover:bg-pink-50">
              <RefreshCw className="w-4 h-4 mr-1" aria-hidden="true" /> Atualizar
            </Button>
            <Button
              type="button"
              onClick={() => { setAddForm(EMPTY_FORM); setShowAddDialog(true); }}
              disabled={!settings?.hasToken}
              className="bg-pink-600 hover:bg-pink-700"
            >
              <Plus className="w-4 h-4 mr-2" aria-hidden="true" /> Nova Expedição Manual
            </Button>
          </div>
        </div>

        {!settings?.hasToken && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Token do Melhor Envio não configurado. Acesse <strong>Configurações</strong> para salvar seu token.
            </AlertDescription>
          </Alert>
        )}

        {/* ── Fila: Pedidos Prontos para Expedição ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="w-5 h-5 text-pink-600" aria-hidden="true" />
              Fila de Expedição — Pedidos Prontos para Envio
            </CardTitle>
            <CardDescription>
              Pedidos com status "Pronto para Envio" que ainda não tiveram a etiqueta gerada.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loadingPending ? (
              <div className="flex items-center justify-center h-24">
                <Loader2 className="w-6 h-6 animate-spin text-pink-600" aria-label="Carregando pedidos para expedição" />
              </div>
            ) : !pendingOrders || pendingOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
                <CheckCircle className="w-8 h-8 text-green-500" />
                <p className="text-sm">Nenhum pedido aguardando expedição.</p>
              </div>
            ) : (
              <div className="divide-y">
                {pendingOrders.map((order: any) => (
                  <div key={order.id} className="flex items-center gap-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">
                        Pedido #{order.orderNumber}
                        <span className="ml-2 text-xs text-muted-foreground">(ID: {order.id})</span>
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {order.deliveryFullName || order.guestName || 'Destinatário não informado'}
                        {order.deliveryCity ? ` — ${order.deliveryCity}/${order.deliveryState}` : ''}
                      </p>
                      {order.shippingZipCode || order.deliveryZipCode ? (
                        <p className="text-xs text-muted-foreground">
                          CEP: {order.deliveryZipCode || order.shippingZipCode}
                        </p>
                      ) : null}
                    </div>
                    <Badge className="bg-orange-100 text-orange-700 shrink-0">Pronto para Envio</Badge>
                    <Button
                      size="sm"
                      type="button"
                      onClick={() => handleSelectOrder(order)}
                      disabled={!settings?.hasToken}
                      className="bg-pink-600 hover:bg-pink-700 shrink-0"
                      aria-label={`Gerar etiqueta do pedido ${order.orderNumber}`}
                    >
                      <ArrowRight className="w-4 h-4 mr-1" aria-hidden="true" /> Gerar Etiqueta
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Expedições já criadas ── */}
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Truck className="w-5 h-5 text-pink-600" aria-hidden="true" />
            Expedições Criadas
          </h2>

          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-pink-600" aria-label="Carregando expedições" />
            </div>
          ) : !shipments || shipments.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
                <Package className="w-10 h-10 text-muted-foreground" />
                <p className="text-muted-foreground text-sm text-center">
                  Nenhuma expedição criada ainda. Use a fila acima para gerar etiquetas.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {shipments.map((shipment: any) => {
                const statusInfo = STATUS_LABELS[shipment.status] || { label: shipment.status, color: 'bg-gray-100 text-gray-700' };
                return (
                  <Card key={shipment.id}>
                    <CardContent className="flex items-center gap-4 py-4">
                      <div className="w-10 h-10 bg-pink-50 rounded-full flex items-center justify-center shrink-0">
                        <Truck className="w-5 h-5 text-pink-600" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold">{shipment.orderNumber ? `Pedido ${shipment.orderNumber}` : `Pedido interno #${shipment.orderId}`}</p>
                        {shipment.orderNumber && (
                          <p className="text-xs text-muted-foreground">ID interno: #{shipment.orderId}</p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {shipment.companyName} — {shipment.serviceName}
                        </p>
                        {shipment.meOrderId && (
                          <p className="text-xs text-muted-foreground">ME Order: {shipment.meOrderId}</p>
                        )}
                        {shipment.trackingCode && (
                          <p className="text-xs font-mono text-blue-600">Rastreio: {shipment.trackingCode}</p>
                        )}
                      </div>
                      <Badge className={statusInfo.color}>{statusInfo.label}</Badge>
                      <div className="flex gap-2 shrink-0">
                        {shipment.status === 'cart' && (
                          <Button
                            size="sm"
                            type="button"
                            onClick={() => handleCheckout(shipment.id)}
                            disabled={checkoutMutation.isPending}
                            className="bg-green-600 hover:bg-green-700 font-semibold"
                            aria-busy={checkoutMutation.isPending}
                          >
                            {checkoutMutation.isPending
                              ? <><Loader2 className="w-4 h-4 animate-spin mr-1" /> Processando...</>
                              : <><CreditCard className="w-4 h-4 mr-1" /> Pagar e Emitir</>}
                          </Button>
                        )}
                        {shipment.labelUrl && (
                          <Button
                            size="sm"
                            type="button"
                            onClick={() => window.open(shipment.labelUrl!, '_blank', 'noopener,noreferrer')}
                            className="bg-pink-600 hover:bg-pink-700 font-semibold"
                            aria-label={`Imprimir etiqueta do pedido ${shipment.orderId} em nova aba`}
                          >
                            <Tag className="w-4 h-4 mr-1" aria-hidden="true" /> Imprimir Etiqueta
                            <ExternalLink className="w-3 h-3 ml-1" aria-hidden="true" />
                          </Button>
                        )}
                        {shipment.status === 'paid' && !shipment.labelUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => refetch()}
                            title="A etiqueta pode levar alguns segundos para ficar disponível"
                          >
                            <RefreshCw className="w-4 h-4 mr-1" /> Buscar Etiqueta
                          </Button>
                        )}
                        {isSuperAdmin && (
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            className="h-9 w-9 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => setShipmentToDelete(shipment)}
                            aria-label={`Excluir pedido interno ${shipment.orderNumber || shipment.orderId}`}
                            title="Excluir pedido interno"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Dialog Nova Expedição */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {addForm.orderId
                  ? `Gerar Etiqueta — Pedido #${addForm.orderId}`
                  : 'Nova Expedição Manual'}
              </DialogTitle>
            </DialogHeader>
            <form id="shipment-entry-form" className="space-y-4 py-2" onSubmit={(event) => { event.preventDefault(); handleAddToCart(); }}>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="shipment-order-id">ID do Pedido *</Label>
                  <Input id="shipment-order-id" placeholder="123" value={addForm.orderId} onChange={setField('orderId')} type="number" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="shipment-service-id">ID do Serviço (Melhor Envio) *</Label>
                  <Input id="shipment-service-id" placeholder="1 = PAC, 2 = SEDEX..." value={addForm.serviceId} onChange={setField('serviceId')} type="number" />
                </div>
                <div className="space-y-2">
                  <Label>Nome do Serviço</Label>
                  <Input placeholder="PAC" value={addForm.serviceName} onChange={setField('serviceName')} />
                </div>
                <div className="space-y-2">
                  <Label>Transportadora</Label>
                  <Input placeholder="Correios" value={addForm.companyName} onChange={setField('companyName')} />
                </div>
              </div>
              {addForm.orderId && addForm.serviceId && (
                <p className="-mt-1 text-xs text-emerald-700">Serviço e transportadora carregados da opção escolhida pelo cliente no checkout.</p>
              )}

              <Separator />
              <p className="text-sm font-semibold">Destinatário</p>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2 col-span-2">
                  <Label>Nome Completo</Label>
                  <Input placeholder="João Silva" value={addForm.recipientName} onChange={setField('recipientName')} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="shipment-recipient-document">CPF / CNPJ <span className="text-red-500">*</span></Label>
                  <Input
                    id="shipment-recipient-document"
                    placeholder="000.000.000-00"
                    value={addForm.recipientDocument}
                    onChange={setField('recipientDocument')}
                    className={!addForm.recipientDocument ? 'border-orange-400 bg-orange-50' : ''}
                  />
                  {!addForm.recipientDocument && (
                    <p className="text-xs text-orange-600">⚠️ CPF/CNPJ não encontrado. Preencha manualmente para evitar rejeição pela transportadora.</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="shipment-recipient-email">E-mail <span className="text-red-500">*</span></Label>
                  <Input
                    id="shipment-recipient-email"
                    type="email"
                    placeholder="cliente@email.com"
                    value={addForm.recipientEmail}
                    onChange={setField('recipientEmail')}
                    className={!addForm.recipientEmail ? 'border-orange-400 bg-orange-50' : ''}
                  />
                  {!addForm.recipientEmail && (
                    <p className="text-xs text-orange-600">⚠️ E-mail não encontrado. Preencha manualmente.</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Telefone</Label>
                  <Input placeholder="(11) 99999-9999" value={addForm.recipientPhone} onChange={setField('recipientPhone')} />
                </div>
                <div className="space-y-2">
                  <Label>CEP</Label>
                  <Input placeholder="00000000" value={addForm.recipientCep} onChange={setField('recipientCep')} />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label>Endereço</Label>
                  <Input placeholder="Rua das Flores" value={addForm.recipientAddress} onChange={setField('recipientAddress')} />
                </div>
                <div className="space-y-2">
                  <Label>Número</Label>
                  <Input placeholder="123" value={addForm.recipientNumber} onChange={setField('recipientNumber')} />
                </div>
                <div className="space-y-2">
                  <Label>Complemento</Label>
                  <Input placeholder="Apto 1" value={addForm.recipientComplement} onChange={setField('recipientComplement')} />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label>Ponto de Referência</Label>
                  <Input placeholder="Em frente à padaria, casa de muro azul" value={addForm.recipientReference} onChange={setField('recipientReference')} />
                </div>
                <div className="space-y-2">
                  <Label>Bairro</Label>
                  <Input placeholder="Centro" value={addForm.recipientDistrict} onChange={setField('recipientDistrict')} />
                </div>
                <div className="space-y-2">
                  <Label>Cidade</Label>
                  <Input placeholder="São Paulo" value={addForm.recipientCity} onChange={setField('recipientCity')} />
                </div>
                <div className="space-y-2">
                  <Label>Estado (UF)</Label>
                  <Input placeholder="SP" maxLength={2} value={addForm.recipientStateAbbr} onChange={setField('recipientStateAbbr')} className="uppercase" />
                </div>
              </div>

              <Separator />
              <p className="text-sm font-semibold">Dimensões do Pacote</p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>Peso (kg)</Label>
                  <Input type="number" min="0.1" step="0.1" value={addForm.weight} onChange={setField('weight')} />
                </div>
                <div className="space-y-2">
                  <Label>Altura (cm)</Label>
                  <Input type="number" min="1" value={addForm.height} onChange={setField('height')} />
                </div>
                <div className="space-y-2">
                  <Label>Largura (cm)</Label>
                  <Input type="number" min="1" value={addForm.width} onChange={setField('width')} />
                </div>
                <div className="space-y-2">
                  <Label>Comprimento (cm)</Label>
                  <Input type="number" min="1" value={addForm.length} onChange={setField('length')} />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label>Valor Declarado (R$) <span className="text-xs text-gray-500">(pré-preenchido com o valor dos produtos)</span></Label>
                  <Input type="number" min="1" step="0.01" value={addForm.insuranceValue} onChange={setField('insuranceValue')} />
                  <p className="text-xs text-gray-500">Usado como base para seguro obrigatório da transportadora.</p>
                </div>
              </div>
            </form>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddDialog(false)}>Cancelar</Button>
              <Button
                type="submit"
                form="shipment-entry-form"
                disabled={addToCartMutation.isPending}
                className="bg-pink-600 hover:bg-pink-700"
                aria-busy={addToCartMutation.isPending}
              >
                {addToCartMutation.isPending
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> Adicionando...</>
                  : <><Package className="w-4 h-4 mr-2" aria-hidden="true" /> Adicionar ao Carrinho</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={Boolean(shipmentToDelete)} onOpenChange={(open) => !open && setShipmentToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir pedido interno da expedição?</AlertDialogTitle>
              <AlertDialogDescription>
                {shipmentToDelete
                  ? `A expedição do pedido ${shipmentToDelete.orderNumber ? shipmentToDelete.orderNumber : `interno #${shipmentToDelete.orderId}`} e seus eventos de rastreamento serão removidos desta lista. Esta ação não exclui o pedido, pagamentos ou itens vendidos e não pode ser desfeita.`
                  : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleteShipmentMutation.isPending}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                className="bg-red-600 hover:bg-red-700"
                disabled={deleteShipmentMutation.isPending}
                aria-busy={deleteShipmentMutation.isPending}
                onClick={(event) => { event.preventDefault(); void handleDeleteShipment(); }}
              >
                {deleteShipmentMutation.isPending ? 'Excluindo...' : 'Confirmar exclusão'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  );
}
