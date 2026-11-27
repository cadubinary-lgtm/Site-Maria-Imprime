
## Hotfix atual — crash de produção no cálculo de limites
- [x] Tornar o conversor de limites seguro para item undefined e objetos legados.
- [x] Adicionar regressão para limites aninhados e fallback sem crash.
- [x] Validar testes, TypeScript, build e diff.
- [x] Salvar checkpoint e atualizar a publicação.

- [x] Adicionar toggle de envio de arte por produto, com padrão true e ocultação segura no configurador
- [x] Propagar a configuração para carrinho, Checkout e Ordem de Serviço, exibindo "Arte pronta / Padrão do produto" quando aplicável.
- [x] Aplicar migration incremental 0047_add_show_artwork_upload e registrar no journal.
- [x] Validar: 21 testes direcionados, pnpm check, pnpm build e git diff --check.

## Evolução atual — seletor de envio de arquivo
- [x] Substituir o switch de Novo Produto e Editar Produto por Arte Completa, Apenas Logo e Oculto.
- [x] Persistir `artworkUploadMode` com fallback legado `showArtworkUpload`.
- [x] Atualizar configurador, carrinho, Checkout e Ordem de Serviço com títulos e rótulos específicos.
- [x] Criar e aplicar a migration incremental 0048_add_artwork_upload_mode.
- [x] Validar: 8 testes direcionados, pnpm check, pnpm build e git diff --check.

## Correção atual — previsão de entrega local com transporte de 0 dias
- [x] Respeitar `deliveryDays` igual a 0 nas opções locais (Moto, Carro e Retirada).
- [x] Exibir data final e legenda distinguindo produção de transporte no ProductDetail, carrinho e Checkout.
- [x] Adicionar regressões para o caso 5 dias de produção + 0 dias de transporte.
- [x] Validar TypeScript, testes direcionados, build e diff.
- [x] Salvar checkpoint publicável.

## Ajustes atuais — resumo unificado do carrinho
- [x] Remover a linha de entrega duplicada dos cards de item da CartPage, mantendo a previsão consolidada no resumo.
- [x] Reposicionar “Continuar comprando” para o resumo, abaixo de “Finalizar Pedido”, com botão arredondado em largura total.
- [x] Ajustar espaçamento e tipografia do cabeçalho de item no CartSidePanel.
- [x] Adicionar regressões estruturais para os três ajustes.
- [x] Validar TypeScript, testes, build e diff.
- [x] Salvar checkpoint publicável.

## Correção atual — painel lateral limpo e transporte local zero
- [x] Remover previsão e entrega duplicadas dos detalhes dos itens no CartSidePanel.
- [x] Preservar `deliveryDays = 0` nas faixas locais mesmo após o cut-off.
- [x] Adicionar regressões para o painel e para Moto/Carro com prazo zero.
- [x] Validar testes, TypeScript, build e diff.
- [x] Salvar checkpoint publicável.

## Correção atual — transição Recomprar produto → Editar item
- [x] Tornar as URLs de edição e recompra distintas e reativas com timestamp.
- [x] Reidratar todos os dados salvos ao entrar novamente em `editCartItemId`, inclusive após recompra do mesmo produto.
- [x] Garantir que o alerta de quantidade só indique progressões Moto → Carro → Transportadora.
- [x] Adicionar regressões e validar TypeScript, testes direcionados, build e diff.
- [x] Salvar checkpoint publicável.

## Ajuste atual — ação “+ Novo produto” no cabeçalho dos itens
- [x] Substituir o link Recomprar produto por “+ Novo produto”, removendo o ícone de recompra.
- [x] Adicionar tooltip informativo com suporte a mouse e toque no CartSidePanel e CartPage.
- [x] Atualizar regressões visuais e validar TypeScript, testes, build e diff.
- [x] Salvar checkpoint publicável.

## Ajuste atual — tamanho dos controles Editar e + Novo produto
- [x] Aumentar levemente a fonte e os ícones informativos nos cabeçalhos dos itens.
- [x] Aplicar espaçamento horizontal uniforme entre Editar item e + Novo produto no CartSidePanel e CartPage.
- [x] Validar TypeScript, testes, build e diff e salvar checkpoint.

## Ajuste atual — tamanho isolado do símbolo “+”
- [ ] Aumentar somente o símbolo “+” de “+ Novo produto” para acompanhar o ícone de Editar item.
- [ ] Validar testes, TypeScript, build e diff e salvar checkpoint.

## Ajuste complementar — alinhamento dos controles do item
- [x] Alinhar verticalmente Editar item e + Novo produto ⓘ à direita no cabeçalho dos itens.
