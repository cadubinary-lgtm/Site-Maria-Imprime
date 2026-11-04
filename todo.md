# Auditoria do pedido PD-1793623440508-194 e fluxo multi-item
- [x] Auditar o estado real do pedido, itens, prévias e expedição.
- [x] Unificar o status visual por item entre Pré-impressão, Todos os Pedidos e acompanhamento do cliente.
- [x] Remover sobreposição de Em Produção quando o item estiver Entregue/Em Transporte/Pronto.
- [x] Corrigir a transição de expedição para atualizar o pedido somente quando todos os itens atingirem a etapa.
- [x] Validar sequência completa de 3 itens: análise, envio individual, expedição parcial, refação individual, reenvio e entrega final, sem dados reais.
- [x] Rodar regressões focadas, TypeScript, diff e build; suíte completa também executada com falhas legadas fora do escopo.

## Resultado da auditoria real
O pedido foi consultado sem mutações: o item `3870001` está em `em_producao`; o item `3870002` está em `refazendo_material` com `correctionAction = rework`. A sequência ponta a ponta foi coberta pelo teste `server/mixed-order-production-e2e.test.ts`, sem inserir pedidos de teste na base.
