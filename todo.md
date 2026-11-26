
## Melhorias conectadas de carrinho e entrega
- [x] Ocultar Opções de Entrega em novos produtos quando o carrinho já tiver frete definido, mantendo reabertura manual.
- [x] Adicionar Alterar forma de envio no CartSidePanel e CartPage com recálculo ao vivo.
- [x] Exibir modalidade do frete, recalcular ao adicionar itens e consolidar previsão pelo maior prazo.
- [x] Revalidar Moto, Carro e transportadoras ao alterar quantidade/remover itens.
- [x] Preservar mapa, endereço, Ponto de Referência, cronômetro de 4s, Checkout e regras existentes.

## Ajustes finos do painel lateral do carrinho
- [x] Fechar o painel no mobile ao alterar o frete e reabri-lo após a nova seleção.
- [x] Padronizar o botão Alterar forma de envio com borda e texto rosa.
- [x] Alinhar o rótulo completo Frete: modalidade e manter somente o valor à direita.

## Refinamentos mobile do painel lateral
- [x] Aguardar o fechamento do painel e rolar para Opções de Entrega com offset de 92px.
- [x] Aplicar entrada lateral suave ao reabrir o painel após a seleção do frete.

## Modal dedicado de alteração de frete
- [x] Criar seleção de frete independente no CartSidePanel, sem reabrir ProductDetail.
- [x] Exibir cards consolidados de frete no resumo do CartPage e remover botão redundante.
- [x] Preservar visibilidade condicional das Opções de Entrega no ProductDetail.

## Refinos visuais do endereço e resumo de frete
- [x] Padronizar caixa verde, botão Editar e espaçamento nos três fluxos.
- [x] Exibir peso consolidado no resumo do CartPage e manter botões sem truncamento.

## Endereço persistido no carrinho e modal de frete
- [x] Persistir snapshot completo do endereço ao adicionar o primeiro produto.
- [x] Priorizar snapshot do carrinho e fallback no perfil dentro do modal.
- [x] Sincronizar edições do modal com carrinho e Checkout.

## Correção do carrinho após login e dimensões consolidadas
- [x] Mesclar carrinho visitante com o carrinho do cliente no login e invalidar consultas imediatamente.
- [x] Consolidar peso por soma, quantidade total e maior dimensão individual no carrinho/modal/checkout.
- [x] Adicionar regressões direcionadas.
- [x] Validar TypeScript, build e diff.
- [x] Salvar checkpoint publicável.

## Tarefa atual — frete e previsão do carrinho
- [x] Rebaixar automaticamente Transportadora → Carro → Moto após remoção/redução, exceto Retirar na Loja.
- [x] Consolidar a maior previsão real de entrega no carrinho e preservar datas individuais na retirada.
- [x] Exibir alerta preventivo antes de aumentar quantidade quando a modalidade subir.
- [x] Adicionar tooltip informativo com peso, maior dimensão e quantidade da modalidade.
- [x] Criar regressões e validar TypeScript, testes, build e diff.


## Tarefa atual — limites por produto e recálculo substitutivo
- [x] Corrigir Máx. de Itens no Carrinho para validar quantidade por produto, sem usar o menor limite global.
- [x] Corrigir a simulação do ProductDetail para exibir apenas o novo frete substitutivo.
- [x] Garantir downgrade imediato para Moto após exclusão ou redução de itens.
- [x] Recalcular previsão, alerta preventivo e tooltip após cada alteração do carrinho.
- [x] Criar regressões e validar TypeScript, testes, build e diff.


## Tarefa atual — edição completa dos itens do carrinho
- [x] Adicionar botão Editar em cada item do CartSidePanel e CartPage.
- [x] Abrir ProductDetail em modo edição e hidratar todas as configurações salvas.
- [x] Atualizar o item existente sem duplicar nem exigir exclusão.
- [x] Preservar arte, endereço, frete e regras de checkout durante a edição.
- [x] Criar regressões e validar TypeScript, testes, build e diff.

## Tarefa atual — sincronização única do frete no carrinho
- [x] Centralizar a seleção consolidada de Moto, Carro e transportadora em uma regra compartilhada.
- [x] Reavaliar a modalidade após adição, exclusão e alteração de quantidade sem manter frete anterior.
- [x] Manter resumo, cards de opções e modal com a mesma modalidade, valor e previsão.
- [x] Criar regressões e validar TypeScript, testes, build e diff.

## Tarefa atual — coordenadas e hierarquia do frete no carrinho
- [x] Enviar latitude/longitude do endereço salvo em todas as consultas do carrinho.
- [x] Reforçar a hierarquia Moto → Carro → transportadora mais barata.
- [x] Corrigir o alerta preventivo para não sugerir Transportadora → Carro.
- [x] Criar regressões e validar TypeScript, testes, build e diff.

## Tarefa atual — recompra discreta por item
- [x] Remover a recompra do rodapé do CartSidePanel.
- [x] Exibir Editar item e Recomprar produto na linha ITEM X DE Y em CartSidePanel e CartPage.
- [x] Abrir o configurador limpo, sem editCartItem nem configurações reaproveitadas.
- [x] Criar regressões e validar TypeScript, testes, build e diff.
