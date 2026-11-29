
## Ajuste atual — sincronização de modalidade/preço e dimensões do frete
- [x] Garantir que rótulo, modalidade selecionada e preço do frete sejam sempre derivados da mesma opção.
- [x] Corrigir todas as comparações de dimensões para converter cm para metros quando necessário.
- [x] Sincronizar a linha Entrega do ProductDetail com a seleção/preço consolidados do carrinho.
- [x] Adicionar regressões para Moto R$15,00, Carro R$35,00 e dimensões 1,00 × 2,00 m.
- [x] Validar testes, TypeScript, build e diff; salvar checkpoint publicável.

## Ajuste atual — quantidade, orientação do rolo e prévia consolidada de frete
- [x] Corrigir incremento/decremento de quantidade para dados numéricos vindos do carrinho.
- [x] Comparar dimensões de lona enrolada pelo menor lado contra a largura e o maior lado contra a altura máximas.
- [x] Manter Moto por R$ 15,00 na simulação multi-produto dentro dos limites.
- [x] Exibir a transportadora mais econômica quando Moto e Carro estiverem indisponíveis.
- [x] Validar casos reais, TypeScript, build, diff e salvar checkpoint publicável.
