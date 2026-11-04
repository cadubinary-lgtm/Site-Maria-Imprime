# Correção da regressão de acabamento e reimpressão
- [x] Manter pedidos com itens em `acabamento_finalizado` na tela Status de Produção mesmo quando o status macro estiver Pronto para retirada/envio.
- [x] Remover o item da tela somente quando o pedido estiver Entregue ou Cancelado.
- [x] Preservar o botão individual de etiqueta/reimpressão no card de cada item em Itens do Pedido, vinculado ao `orderItemId`.
- [x] Adicionar regressão específica sem alterar a mutation existente de acabamento nem os comandos de etiqueta.
- [x] TypeScript, 21 testes focados, build e diff check aprovados.
