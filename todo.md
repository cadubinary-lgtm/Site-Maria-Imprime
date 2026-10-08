
## Central de Vendas — faixas cinza nas variações
- [x] Adicionar fundo cinza discreto em cada opção de variação
- [x] Preservar destaque rosa da opção selecionada e a lógica atual
- [x] Atualizar regressão visual, validar TypeScript, regressão, build e diff; captura visual bloqueada pela rota protegida

## Central do Vendedor — impressão da Ordem de Serviço
- [x] Adicionar botão Imprimir OS no detalhe compartilhado do vendedor
- [x] Reutilizar a tela e a lógica de impressão administrativa em rota autenticada do vendedor
- [x] Preservar retorno, PDF, impressão A4/térmica e dados do pedido
- [x] Validar TypeScript, 7 regressões focadas, build e diff

## Ordem de Serviço — vendedor e status de pagamento
- [x] Exibir o vendedor somente abaixo do número do pedido, sem duplicidade
- [x] Exibir parcelas, status e valores reais somente no documento do vendedor
- [x] Usar “Recebido pelo vendedor” para o sinal e pagamento total
- [x] Corrigir especificações, medidas e fallbacks sem `[object Object]`
- [x] Exibir Pagamento Total ou Pagamento na Retirada no resumo financeiro
- [x] Validar 8 regressões focadas, TypeScript, build e diff; captura autenticada não disponível no sandbox
