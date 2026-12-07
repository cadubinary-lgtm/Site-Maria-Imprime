
## Ajuste anterior — indicador de limites dimensionais da MOTO em Medidas
- [x] Exibir no configurador os limites máximos de largura e altura da MOTO quando cadastrados no produto.
- [x] Avisar quando as medidas informadas ultrapassarem largura ou altura e indicar que a MOTO não estará disponível.
- [x] Criar regressão estrutural, validar testes, pnpm check, build e diff.
- [x] Salvar checkpoint publicável.

### Validação anterior
Foram aprovados 24 testes direcionados, `pnpm check`, `pnpm build` e `git diff --check`. Os avisos do build são preexistentes e relacionados a chunks grandes e jspdf.

## Correção anterior — Moto para produtos enroláveis e preço sincronizado
- [x] Para produtos enroláveis por m²/metro linear, validar apenas o menor lado individual contra Largura Máxima Moto e o peso total; ignorar Altura Máxima Moto.
- [x] Manter validação de altura para produtos rígidos/não enroláveis.
- [x] Remover dimensões fictícias do tooltip quando não houver medida variável e exibir as medidas reais quando houver.
- [x] Garantir que a modalidade Moto seja persistida com a cotação/preço da própria Moto.
- [x] Validar com regressões, pnpm check, pnpm build e checkpoint publicável.

### Validação anterior
Foram aprovados 31 testes direcionados, `pnpm check`, `pnpm build` e `git diff --check`.

## Correção atual — transportadoras para lonas com medidas personalizadas
- [x] Manter medidas reais digitadas pelo cliente somente na elegibilidade local de MOTO/CARRO.
- [x] Enviar à cotação nacional as dimensões administrativas do produto, evitando que 1 × 15 m seja tratado como pacote postal de 1.500 cm.
- [x] Garantir que transportadoras apareçam quando MOTO e CARRO estiverem indisponíveis.
- [x] Adicionar regressão e validar testes, pnpm check, pnpm build, diff e checkpoint.

### Validação atual
Foram aprovados 33 testes diretamente afetados, incluindo a exibição da transportadora quando MOTO e CARRO ficam indisponíveis, `pnpm check`, `pnpm build` e `git diff --check`. Os testes antigos de `local-distance.test.ts` continuam com falhas preexistentes relacionadas a `postcode` e `itemCount`, fora do escopo desta correção.

## Correção atual — previsão e limite efetivo da MOTO no carrinho
- [x] Recalcular a data da entrega com a mesma soma de produção + transporte exibida na legenda, sem reutilizar snapshot antigo após trocar a modalidade.
- [x] Exibir no indicador o menor limite de peso da MOTO aplicável aos produtos do carrinho, respeitando limites individuais como 5 kg.
- [x] Adicionar regressões, validar `pnpm check`, `pnpm build`, diff e salvar checkpoint publicável.

### Validação atual
Foram aprovados 11 testes direcionados, `pnpm check`, `pnpm build` e `git diff --check`. Permanecem apenas avisos preexistentes do build sobre chunks grandes e a importação do `jspdf`.

## Correção atual — alerta preventivo após mudança para transportadora
- [x] Ocultar o alerta de +1 unidade assim que a modalidade efetiva do carrinho for Transportadora.
- [x] Preservar integralmente cálculo, datas, valores e visual; validar `pnpm check`, `pnpm build` e checkpoint.

### Validação atual
Foram aprovados 12 testes direcionados, `pnpm check`, `pnpm build` e `git diff --check`. Permanecem apenas avisos preexistentes do build sobre chunks grandes e a importação do `jspdf`.

## Correção atual — forma de pagamento única no Checkout
- [x] Tornar os quadros PIX e Cartão do ProductDetail somente informativos.
- [x] Gravar cada item com preço base uniforme e manter o preço PIX como referência do item.
- [x] Preservar a aplicação uniforme de PIX/Cartão exclusivamente no Checkout; validar e salvar checkpoint.

### Validação atual
Regressão nova de pagamento uniforme aprovada, `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes e `jspdf`; há uma expectativa estrutural antiga em `product-payment-pricing.test.ts` fora desta correção.

## Correção atual — totais PIX e Cartão no resumo do carrinho
- [x] Exibir no CartSidePanel e CartPage o total no PIX e o total no Cartão, somando o mesmo frete do pedido.
- [x] Preservar cálculo de frete, prazos, itens, Checkout e layout existente.
- [x] Validar com `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint.

## Correção atual — totais PIX e Cartão no resumo do carrinho
- [x] Exibir no CartSidePanel e CartPage o total no PIX e o total no Cartão, somando o mesmo frete do pedido.
- [x] Preservar cálculo de frete, prazos, itens, Checkout e layout existente.
- [x] Validar com `pnpm check`, `pnpm build` e `git diff --check`; salvar checkpoint.

### Validação atual
`pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém somente avisos preexistentes sobre chunks grandes, importação do `jspdf` e configuração `pnpm` legada.

## Correção atual — salvar métodos de pagamento sem credenciais obrigatórias
- [x] Permitir salvar PIX e Cartão sem Access Token ou Public Key preenchidos.
- [x] Invalidar configurações públicas e administrativas após salvar para refletir a alteração imediatamente.
- [x] Adicionar regressão estrutural e validar `pnpm check`, `pnpm build`, `git diff --check` e checkpoint publicável.

### Validação atual
Teste focado do Mercado Pago aprovado (4 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém somente avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção atual — autenticação administrativa do Mercado Pago
- [x] Alinhar leitura, salvamento e teste das configurações ao `adminOrManusAuthProcedure` usado pelo painel Admin.
- [x] Garantir que PIX/Cartão sejam gravados pela sessão administrativa e continuem atualizando a vitrine.
- [x] Adicionar regressão e validar `pnpm check`, `pnpm build`, `git diff --check` e checkpoint publicável.

### Validação atual
Teste focado do Mercado Pago aprovado (5 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém somente avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Ajuste atual — contraste do campo de criação de senha no Checkout
- [x] Aplicar fundo branco e borda cinza suave exclusivamente ao input `createAccountPassword`.
- [x] Preservar integralmente regras de frete, pagamento, carrinho e fluxo do Checkout.
- [x] Validar `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint publicável.

### Validação atual
Teste focado do Checkout aprovado (9 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém somente avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Ajuste atual — tipografia dos cards no modo Somente PIX
- [x] Reduzir fonte/tracking do título e manter o nome completo em uma única linha.
- [x] No mobile, posicionar “no Pix” inteiro na linha abaixo do valor, alinhado à esquerda.
- [x] Validar `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint publicável.

### Validação atual
`pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e a configuração legada do pnpm.

## Correção atual — limite de parcelas por produto
- [x] Adicionar maxInstallments em produtos e itens do carrinho, com padrão seguro de 12x para produtos existentes.
- [x] Adicionar seletor de parcelas nos formulários Novo Produto e Editar Produto.
- [x] Limitar e ocultar as parcelas do Cartão no Checkout pelo menor limite do carrinho.
- [x] Validar com `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint.

## Correção atual — sincronização do limite no Checkout
- [x] Fazer o Checkout usar o limite de parcelas atualmente cadastrado no produto, evitando que o snapshot antigo do item no carrinho mantenha 12x após o produto ser alterado para 1x.
- [x] Criar regressão estrutural e validar com `pnpm check`, `pnpm build` e `git diff --check`.

### Validação atual
Regressão estrutural aprovada (8 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção atual — modo de pagamento global da loja
- [x] Usar a configuração existente de aceitação de cartão no Admin e inicializá-la como Somente PIX.
- [x] Expor a configuração publicamente e reorganizar Home, cards, ProductDetail, carrinhos e Checkout quando cartão estiver desativado.
- [x] Criar regressão estrutural e validar com `pnpm check`, `pnpm build` e `git diff --check`.

### Validação atual
Configuração global persistida com `mercadopagoCardEnabled = 0` no banco. Regressão estrutural do modo de pagamento aprovada (3 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. Os avisos do build são preexistentes e relacionados ao `jspdf`, chunks grandes e configuração legada do pnpm.

## Ajuste visual atual — cards de produto no modo Somente PIX
- [x] Manter o título do produto em uma única linha nos cards.
- [x] Alinhar o preço PIX à esquerda e reforçar o botão “Ver opções” somente no modo Somente PIX.
- [x] Validar `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint.

### Validação atual
Regressão estrutural aprovada (4 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. Os avisos do build são preexistentes e relacionados ao `jspdf`, chunks grandes e configuração legada do pnpm.

## Alteração atual — subtítulo controlável nos cards de produto
- [x] Adicionar e persistir o campo opcional Linha 2 do Título no Card (Subtítulo) no schema, migration, contratos e formulários administrativos.
- [x] Renderizar duas linhas controladas nos cards públicos, com altura reservada para cards sem subtítulo.
- [x] Exibir o nome combinado Nome + Subtítulo nas páginas internas, carrinho, Checkout e superfícies relacionadas, preservando snapshots legados.
- [x] Validar `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint publicável.

### Validação atual
Regressão estrutural do subtítulo aprovada, migration `0125_add_product_card_subtitle.sql` aplicada no banco, `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção atual — sincronização do toggle Aceitar Pagamento no Cartão
- [x] Normalizar valores tinyint/string do banco no endpoint público e no painel Admin.
- [x] Garantir que o card público volte a exibir PIX + Cartão quando o toggle estiver ligado.
- [x] Validar regressão, `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint publicável.

### Validação atual
Valor bruto confirmado no banco como `"0"`, causa do falso estado ligado no Admin. Regressões direcionadas aprovadas (8 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. O card público continua em Somente PIX enquanto o valor salvo permanecer 0; ao ativar e salvar o toggle, o retorno normalizado será `cardEnabled: true` e o layout PIX + Cartão aparecerá.

## Correção atual — organização do modal de endereço e complemento
- [x] Reorganizar Bairro/Número na primeira linha e Complemento/Ponto de referência na segunda, com comportamento responsivo.
- [x] Persistir o complemento nos snapshots do carrinho/Checkout, no configurador e no perfil do cliente logado.
- [x] Manter o campo de senha opcional do Checkout com `bg-white border-gray-200 pr-10`.
- [x] Adicionar regressão estrutural dos placeholders, ordem visual e persistência do complemento.

### Validação atual
Teste estrutural novo aprovado, `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção atual — exibição do complemento no endereço
- [x] Incluir o complemento após o número na caixa verde e nas superfícies de endereço.
- [x] Garantir que o complemento salvo seja carregado automaticamente no Checkout.
- [x] Validar com uma rodada de `pnpm check`, `pnpm build`, `git diff --check` e checkpoint publicável.

### Validação atual
Regressão estrutural do complemento aprovada, `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Ajuste atual — grid financeiro do cadastro de produtos
- [x] Ampliar responsivamente as colunas financeiras em Novo Produto e Editar Produto.
- [x] Abreviar a opção para `1x (Ocultar parcelas)` sem alterar valores ou regras.
- [x] Validar com `pnpm check`, `pnpm build`, `git diff --check` e checkpoint publicável.

### Validação atual
Teste estrutural administrativo aprovado, incluindo `xl:col-span-3` para Parcelas no Cartão nos dois formulários, `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Ajuste atual — quadros de preço empilhados no ProductDetail
- [x] Restaurar os quadros Preço Especial no Pix e No Cartão para uma coluna com largura total.
- [x] Preservar integralmente Admin, frete, carrinho e Checkout.
- [x] Validar com `pnpm check`, `pnpm build`, `git diff --check` e checkpoint publicável.

### Validação atual
Teste focado do layout dos quadros de preço aprovado; `pnpm check`, `pnpm build` e `git diff --check` aprovados. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Recurso atual — imagem informativa nas opções de variação
- [x] Adicionar infoImageUrl opcional às opções de variação, com migration e persistência.
- [x] Permitir upload/substituição/remoção no Admin de Variações Offset e Comunicação Visual.
- [x] Exibir ícone ⓘ e popover/modal da imagem somente quando cadastrada no ProductDetail.
- [x] Preservar frete, carrinho, Checkout, pagamentos e preços; validar e salvar checkpoint.

### Validação atual
Teste focado aprovado (3 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. A migration `0126_add_variation_option_info_image.sql` foi aplicada com sucesso; permanecem apenas avisos preexistentes do build sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Refinamento atual — imagem informativa das variações
- [x] Abrir o modal somente por clique/toque, removendo o gatilho hover.
- [x] Exibir miniatura real no Admin quando houver imagem informativa.
- [x] Usar gap-3 entre editar, imagem/miniatura e excluir; validar e salvar checkpoint.

## Ajuste atual — tamanho da lixeira de imagem informativa
- [x] Igualar a lixeira de remover imagem à lixeira de excluir opção (14px / w-3.5 h-3.5).
- [x] Validar com pnpm check, pnpm build e salvar checkpoint.

### Validação atual
Teste focado aprovado (3 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. Permanecem apenas avisos preexistentes do build sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Ajuste atual — estados iniciais do ProductDetail
- [x] Abrir especificações técnicas por padrão.
- [x] Manter resumo do pedido fechado por padrão.
- [x] Validar com pnpm check, pnpm build e salvar checkpoint.

### Validação atual
Teste focado aprovado (2 testes), `pnpm check`, `pnpm build` e `git diff --check` aprovados. Permanecem apenas avisos preexistentes do build sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Recurso atual — frete grátis condicional por produto
- [x] Adicionar regras estruturadas de frete grátis local e transportadoras ao produto, com migrations 0127 e 0128 aplicadas de forma não destrutiva e contratos admin validados no servidor.
- [x] Implementar ativação e CRUD de faixas locais e estados/UF no Editar Produto → Logística e também no Novo Produto, com persistência do JSON estruturado.
- [x] Aplicar regras no cálculo oficial de frete, carrinho, modal, CartPage, ProductDetail e Checkout, exigindo todos os produtos elegíveis, subtotal, peso, distância/UF e seleção econômica, sem alterar elegibilidade, dimensões, prazos ou pagamentos existentes.
- [x] Revalidar frete zero no `checkout.createOrder` (retirada, snapshot local e UF/subtotal/peso para transportadoras), criar testes unitários direcionados e validar `pnpm check`, `pnpm build` e `git diff --check`.

### Validação atual
O teste direcionado `server/free-shipping-rules.test.ts` passou com 6 testes. `pnpm check`, `pnpm build` e `git diff --check` passaram; o build mantém apenas avisos preexistentes de chunks grandes/jspdf. A suíte global legada foi executada, mas continua contendo 141 falhas estruturais preexistentes em 85 arquivos não relacionados a esta feature.

## Barra de progresso para frete grátis
- [x] Exibir no resumo do CartSidePanel e da CartPage o progresso do subtotal até a meta de frete grátis aplicável, sem alterar cálculo ou seleção de envio.
- [x] Validar TypeScript, 7 testes direcionados, build, diff e checkpoint publicável.

## Correção atual — persistência das regras de frete grátis local
- [x] Incluir `freeShippingRules` na assinatura do autosave da aba Logística para salvar ativação, faixas e valores alterados.
- [x] Adicionar regressão estrutural e validar cotação/persistência sem alterar regras existentes de frete ou Checkout.
- [x] Rodar `pnpm check`, teste direcionado, `pnpm build`, `git diff --check` e salvar checkpoint publicável.

## Correção atual — CEP geral, complementação automática e desconto de retirada
- [x] Tornar parâmetros opcionais/null da cotação tolerantes e calcular distância para CEPs gerais sem rua/bairro.
- [x] Reabrir automaticamente Complete o endereço de entrega quando CEP válido não tiver bairro ou número.
- [x] Aplicar pickupDiscount elegível na cotação de Retirar na Loja e refletir o abatimento no Produto, Carrinho e Checkout.
- [x] Validar CEP 28930-000, pnpm check, testes direcionados, pnpm build e diff.


## Ajuste atual — fundo do Dashboard Admin
- [x] Aplicar fundo cinza claro no container principal do Dashboard Admin, mantendo cards internos brancos.
- [x] Rodar pnpm check, pnpm build e git diff --check.
- [x] Salvar checkpoint publicável.


## Ajuste atual — fundo dos dashboards administrativos
- [x] Aplicar fundo cinza claro no layout compartilhado do Admin, cobrindo Vendas, Financeiro, Fiscal, Produtos e Logística sem alterar cards internos.
- [x] Rodar pnpm check, pnpm build e git diff --check.
- [x] Salvar checkpoint publicável.

## Correção atual — cotação rejeitada por UF vazia
- [x] Impedir que o ProductDetail envie `destinationState: ""` durante a atualização assíncrona do CEP.
- [x] Limpar o erro transitório quando uma cotação válida retornar.
- [x] Adicionar teste de regressão, validar `pnpm check`, `pnpm build` e `git diff --check`.
- [x] Salvar checkpoint publicável.


## Ajuste visual atual — campos de endereço sem exemplos
- [x] Remover os textos de exemplo dos placeholders de Bairro, Número, Complemento e Ponto de referência.
- [x] Validar o projeto e salvar checkpoint publicável.


## Correção atual — MOTO exibida acima do limite de peso
- [x] Impedir que o alerta de +1 unidade apareça quando a MOTO atual já está inelegível.
- [x] Garantir que a seleção efetiva recotada substitua uma MOTO inválida por Carro ou transportadora.
- [x] Adicionar regressão para carrinho acima de 5 kg, validar e salvar checkpoint.


## Correção atual — recotação não persistida visualmente após alterar quantidade
- [x] Evitar que o estado pending de updateShipping cancele a recotação local.
- [x] Garantir invalidação/refetch após salvar Carro ou transportadora.
- [x] Adicionar regressão, validar e salvar checkpoint.


## Ajuste visual atual — carrinho mobile em uma única janela rolável
- [x] Fazer o painel inteiro rolar no mobile, evitando produtos atrás do resumo.
- [x] Preservar a lista/rodapé separados no desktop.
- [x] Validar layout estrutural, TypeScript, build e checkpoint.

- [x] Corrigir recotação do carrinho: 7 kg acima do limite da MOTO ainda exibe MOTO; usar limites individuais do produto no CartSidePanel e sincronizar modalidade/preço.

## Nova funcionalidade — frete grátis global por pedido
- [x] Adicionar toggle global e regras de valor, peso e distância nas configurações de logística.
- [x] Aplicar a regra ao pedido inteiro no configurador/carrinho, preservando MOTO, CARRO, transportadoras e Checkout.
- [x] Exibir aviso quando o segundo produto fizer o pedido perder o frete grátis.
- [x] Criar regressões, validar check/build/diff e salvar checkpoint.

## Correção — recotação de MOTO/CARRO por dimensões reais do carrinho
- [x] Repassar medidas configuradas e modo dimensional à elegibilidade final do carrinho/painel.
- [x] Criar regressão para lona 2 × 2 m acima da largura máxima da MOTO.
- [x] Validar check/build/diff e salvar checkpoint.

## Correção atual — erro ao alterar forma de envio
- [x] Corrigir o payload do modal para não enviar `destinationState` vazio ou inválido quando o CEP geral não possui UF/endereço completo.
- [x] Preservar seleção, recotação, endereço, mapa, MOTO/CARRO/transportadoras e Checkout.
- [x] Adicionar regressão estrutural, executar testes focados, `pnpm check`, `pnpm build`, `git diff --check` e salvar checkpoint publicável.

### Validação atual
Foram aprovados 49 testes focados (`cart-shipping-ux`, `delivery-cep-ux` e `cart-shipping-recalculation`), `pnpm check`, `pnpm build` e `git diff --check`. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção atual — UF vazia no ProductDetail em edição de item
- [x] Normalizar `destinationState` nos recálculos do ProductDetail e do Checkout, omitindo UF vazia ou inválida.
- [x] Adicionar regressão estrutural para edição de item e validar testes focados, `pnpm check`, `pnpm build` e `git diff --check`.
- [x] Salvar checkpoint publicável.

### Validação atual
Foram aprovados 50 testes focados, `pnpm check`, `pnpm build` e `git diff --check`. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção atual — largura real da MOTO em medidas 2 × 1 m
- [x] Comparar a primeira medida como largura, sem reordenar 2 × 1 para 1 × 2.
- [x] Aplicar a mesma decisão no configurador, carrinho, modal de alteração e Checkout.
- [x] Criar regressões, validar check/build/diff e salvar checkpoint publicável.

### Validação atual
Foram aprovados 68 testes focados de elegibilidade, carrinho e fluxo local, além de `pnpm check`, `pnpm build` e `git diff --check`. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção atual — dimensões editadas não recotavam o frete
- [x] Aceitar snapshots antigos `1x2` e salvar novas medidas como `1x2m`.
- [x] Garantir que a medida editada seja usada no carrinho, modal, Checkout e recotação de MOTO/CARRO.
- [x] Criar regressão, validar check/build/diff e salvar checkpoint publicável.

### Validação atual
Foram aprovados 66 testes focados de edição, parser de dimensões e recotação local, além de `pnpm check`, `pnpm build` e `git diff --check`. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.
