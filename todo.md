## Central de Vendas — paridade integral com configurador da loja
- [x] Reutilizar a mesma base de preço efetivo, área, metro linear e prazo
- [x] Reproduzir variações e atributos obrigatórios no fluxo do vendedor
- [x] Impedir fechamento incompleto e evitar duplicidade de frete no item
- [x] Validar visualmente a rota protegida, concluir build final e salvar checkpoint

## Financeiro — recebimento parcial e pedido pronto
- [x] Tornar o valor do modal editável e inicializar com o saldo pendente
- [x] Persistir pagamento parcial, status Sinal Pago (Parcial) e saldo devedor
- [x] Exibir alerta ao status pronto para entrega ou retirada
- [x] Validar migração, TypeScript, regressões, build e diff

## Financeiro — integração do sinal nas visões do caixa
- [x] Exibir o sinal em Contas Recebidas e manter o saldo em Contas a Receber
- [x] Incluir o lançamento parcial no Fluxo de Caixa com data e forma de pagamento
- [x] Cobrir a integração com regressão, build e checkpoint

## Financeiro — parcelas e baixa integrada por pedido
- [x] Persistir as parcelas 1 (sinal) e 2 (entrega) ao criar venda com sinal
- [x] Baixar a parcela correta, sincronizar status do pedido e registrar todas as visões em transação
- [x] Finalizar o pedido ao quitar o saldo na retirada e validar migrações, testes, build e checkpoint

## Correção — baixa financeira com status operacional válido
- [x] Não gravar o status inexistente `pago` na tabela de pedidos
- [x] Preservar o status atual e usar `finalizado` somente após quitação em pedido pronto
- [x] Validar regressão do erro, TypeScript, build e checkpoint

## Correção — pagamentos parciais nos Relatórios Financeiros
- [x] Usar lançamentos financeiros recebidos como fonte dos indicadores do período
- [x] Exibir parcial em forma de pagamento, evolução diária e ranking sem inflar o total
- [x] Validar regressões, TypeScript, build e checkpoint

## Correção — pagamentos parciais no Dashboard Financeiro
- [x] Calcular cards de recebido pelo valor dos lançamentos financeiros
- [x] Incluir sinais na evolução mensal, ticket médio e vendas por segmento
- [x] Manter saldo pendente baseado em amountDue e validar build/checkpoint

## Correção — atalhos do Dashboard Financeiro
- [x] Apontar Contas a Receber, Contas Recebidas e Retirada para as rotas novas
- [x] Apontar Fluxo de Caixa e Relatórios para as rotas novas
- [x] Validar regressão, TypeScript, build e checkpoint
