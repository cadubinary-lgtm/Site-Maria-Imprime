# Status automático após acabamento finalizado
- [x] Identificada a mutation de acabamento e a regra de retirada versus envio.
- [x] O item passa automaticamente para `pronto_retirada` em compras para pickup/retirada ou `pronto_entrega` em compras com entrega.
- [x] A visão Itens do Pedido e o acompanhamento do cliente usam o status individual persistido.
- [x] O rótulo visível `Pronto para entrega` foi padronizado como `Pronto para envio`, preservando `pronto_entrega` como código interno.
- [x] A fila de etiquetas continua encontrando os itens prontos, inclusive em pedidos multi-item.
- [x] TypeScript, 29 testes focados, diff check e build passaram.

## Impressão e reimpressão por item
- [ ] Ao imprimir a primeira etiqueta, alterar o status individual para pronto para retirada/envio.
- [ ] Manter o item na lista Já Impressos até o pedido ser entregue ou cancelado.
- [ ] Disponibilizar reimpressão individual no detalhe administrativo do pedido.
