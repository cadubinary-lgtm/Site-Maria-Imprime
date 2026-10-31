
# Auditoria de envio e filtro de refações
- [x] Exibir no `OrderItemWorkflowCard` o operador e a data/hora reais do log “Iniciou produção”, com atualização periódica.
- [x] Incluir `correctionAction` no retorno de itens da listagem geral, sem alterar a mutation de produção.
- [x] Adicionar botão clicável “Refazendo material” em Todos os Pedidos, com filtro por item/status e persistência na URL.
- [x] TypeScript, 13 testes focados, diff check e build de produção aprovados.

# Sincronização final e permissões por item
- [x] Derivar o status visual do item a partir do status global final do pedido sem sobrescrever o estado salvo do item.
- [x] Liberar alteração de status somente para Admin/Superadmin no detalhe de Todos os Pedidos.
- [x] Manter o campo bloqueado na Pré-impressão e isolar refação ao `orderItemId`.
- [x] Criar regressões, validar TypeScript, 13 testes focados, diff check e build de produção.
- [x] Corrigir o gate visual: o Admin pode editar somente o seletor, enquanto upload, aprovação e comunicação permanecem bloqueados.

# Sincronização final e permissões por item
- [x] Status visual acompanha etapas finais do pedido sem resetar itens individualmente.
- [x] Somente Admin/Superadmin pode editar o status de item enviado no detalhe de Todos os Pedidos; Pré-impressão permanece bloqueada.
- [x] Refação é enviada com `orderItemId`, mantendo os demais itens intactos.
- [x] TypeScript, 13 testes focados, diff check e build de produção aprovados.

# Retorno de Refazer Material à Pré-impressão
- [x] Mostrar `Refazer Material` no seletor e manter `Refazendo Material` como tag visual.
- [x] Reabrir somente o item escolhido com `preProductionStatus: liberado_analise` e `correctionAction: rework`.
- [x] Recolocar o pedido em `Em Produção` sem modificar os demais itens.
- [x] Incluir itens com refação na fila de Pré-impressão e enviar notificação específica ao cliente.
- [x] TypeScript, 16 testes focados, diff check e build de produção aprovados.

# Refação: vínculo de item, fila exclusiva e etiqueta
- [x] Garantir que `orderItemId` permaneça o ID selecionado do início ao fim da mutation, derivando o pedido no backend e rejeitando divergências.
- [x] Criar seção exclusiva “Refazer Material / Pronto para iniciar a produção” na Pré-impressão.
- [x] Reenviar o item refeito para produção como `pendente`, limpando somente o bloqueio desse item.
- [x] Marcar e imprimir etiqueta “MATERIAL REFEITO” com prévia e especificações do item.
- [x] Adicionar identificação visual `Item X/Y` nos dois usos do cartão compartilhado.
- [x] Criar regressão; TypeScript, 17 testes focados, diff check e build de produção aprovados.
