

## Investigação atual — frete grátis não aparecia para o comprador
- [x] Garantir que regras locais por km solicitem distância mesmo quando o CEP também coincide com uma faixa local por CEP.
- [x] Validar a correção com testes focados, `pnpm check`, `pnpm build` e `git diff --check`.

## Correção atual — snapshots 2x2m não bloqueavam MOTO no carrinho
- [x] Corrigir o parser para reconhecer o formato compacto `2x2m` salvo pelo configurador.
- [x] Usar `customDimensions` como fonte prioritária na elegibilidade local, mesmo quando `calculationType` vier ausente ou inconsistente.
- [x] Aplicar a mesma regra no CartPage, CartSidePanel, modal Alterar forma de envio, alertas, ProductDetail e Checkout.
- [x] Cobrir os cenários 1×2 → 2×2 e carrinho misto 1×2 + 2×2.

### Validação atual
Foram aprovados 70 testes focados, `pnpm check`, `pnpm build` e `git diff --check`. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção em validação — regras ausentes no carrinho e apagadas na edição
- [x] Devolver os snapshots de frete grátis na leitura de carrinhos de cliente e visitante; recuperar somente snapshots nulos a partir do produto sem sobrescrever regras explícitas; normalizar booleanos SQL 0/1.
- [x] Preservar regras omitidas na edição e enviar as regras do produto no configurador.
- [x] Contabilizar valor e peso unitário do produto em configuração, substituindo apenas o item editado na prévia.
- [x] Testar cotação elegível, recarga do carrinho, edição, perda de elegibilidade e limites existentes sem mudar faixas comerciais.
- [x] Executar 150 testes focados, TypeScript, build e diff aprovados.

Validação na interface da prévia: CEP 28907-090, distância 2,4224 km, lona 1 × 2 m (R$ 120 / 1 kg) mostrou Moto grátis; inclusão e recarga do carrinho mantiveram Grátis; edição do mesmo item para 1 × 3 m (R$ 180 / 1,5 kg) manteve Grátis; quantidade 4 (6 kg) recotou para Carro R$ 35; modal Alterar forma de envio também mostrou apenas Carro R$ 35 e retirada. Item temporário removido, sem criação de pedido ou pagamento. Não foram alteradas faixas, limites, dimensões, prazos, layout ou código do Checkout. CEP/endereços fora de 1–15 km continuam inelegíveis conforme regra existente.

## Correção solicitada — custo efetivo do frete grátis sobre a base 9a9c6094
- [x] Aplicar elegibilidade reativa ao valor cobrado em CartSidePanel, CartPage, CheckoutPage e ProductDetail, sem alterar modalidades/limites nem as consultas do carrinho.
- [x] Preservar preço normal da cotação para exibição riscada e restauração ao perder elegibilidade.
- [x] Validar valor, peso, itens e distância/UF em testes e conferir os fluxos afetados.
- [x] Executar `pnpm check` e `pnpm build` uma vez cada, sequencialmente, com aprovação.

Validação desta rodada: 74 testes focados aprovados em seis arquivos e `git diff --check` aprovado. O helper financeiro reavalia regras por produto e limites globais com os valores atuais; a cotação preserva preço original e metadados, inclusive quando a opção selecionada é simplificada. Mantidas as consultas de carrinho e o schema da base restaurada, sem recuperar os campos separados de produtos revertidos pelo usuário.

Interface real: CEP 28907-090 a 2,4224 km, Lona 1 × 3 m, 1,5 kg, subtotal R$ 180 mostrou Moto com R$ 15 riscado, Frete Grátis e total R$ 180 em CartPage, CartSidePanel e ProductDetail. Quantidade 4, 6 kg, retornou a Carro R$ 35, total R$ 755. Ao reduzir pela interface para quantidade 3, 4,5 kg, o Checkout mostrou Moto com R$ 15 riscado, Frete Grátis e total R$ 540 após a recotação. Não foi enviado pedido nem pagamento. O item temporário 8370003 foi removido e a API confirmou o carrinho de teste vazio; snapshots de endereço da sessão de teste foram limpos.

A faixa comercial real da Lona permanece 1–15 km, mínimo R$ 100 e máximo 5 kg. O endereço testado no CEP 28908-200 foi cotado a 0,7164 km, fora do limite mínimo, e deve manter o frete pago; nenhuma regra comercial foi alterada para forçar gratuidade. O build contém apenas os avisos preexistentes de chunks grandes, jspdf e configuração legada do pnpm.

## Quadro dinâmico de limites no bloco Medidas — ProductDetail
- [x] Atualizar somente texto/estado informativo para MOTO, CARRO ou Transportadora usando as avaliações existentes, sem mudar regras/cotações/carrinho/Checkout.
- [x] Validar os três estados e a reatividade de medidas/peso com regressão e interface.
- [x] Executar `pnpm check` e depois `pnpm build` uma vez cada, aprovados, preparando checkpoint publicável.

Alteração funcional restrita ao JSX do quadro de Medidas em ProductDetail. Usa `localDeliveryEligibility` já calculada, sem nova regra de frete. Interface conferida sem adicionar itens: 1 × 5 m mostrou MOTO (largura 1,50 m, peso 5 kg); 2 × 5 m mostrou alerta amarelo de CARRO (peso máximo 20 kg); 10 × 5 m mostrou limite de CARRO excedido e orientação para Transportadora; retorno a 1 × 5 m restaurou MOTO. Foram aprovados 27 testes (6 de renderização do JSX real e 21 de elegibilidade existente), check e build sequenciais uma vez cada e diff sem erros. Permanecem apenas avisos preexistentes do build.

## Banner de Frete Grátis na Home com controle administrativo
- [x] Inserir a arte original abaixo de Acesso rápido e acima dos destaques, responsiva e sem recorte.
- [x] Abrir modal acessível de regras e produtos participantes, sem alterar cálculos nem cards.
- [x] Reutilizar upload existente e persistência isolada para substituir/ativar/desativar o banner no Admin.
- [x] Testar desktop/mobile; executar check e build uma vez cada, sequencialmente, aprovados; preparar checkpoint.

Arte original preservada no storage público, sem recorte, com w-full/h-auto/object-contain. Configurações do site → Banners da Home permite trocar imagem, restaurar arte original e ocultar/exibir apenas o banner (não controla campanhas). Migration aditiva 0132 gerada com drizzle-kit sobre o schema isolado, revisada e aplicada; cria somente homePromotionSettings. O modal lê projeções públicas de produtos ativos e limites de campanha, sem expor credenciais de logística ou alterar elegibilidade/cotações. Mostra faixas locais, descontos na retirada, UFs participantes e links para os produtos.

Validação: 57 testes aprovados (helper informativo, contratos de interface e router com autenticação/banco simulados); pnpm check seguido de pnpm build, uma vez cada, aprovados. Conferidas capturas desktop 1280 px, Home mobile 390 px e tela administrativa autenticada da prévia. Clique real abriu modal com a Lona participante e sua faixa atualmente cadastrada; imagem carregada com object-fit contain, largura 1233 px e altura proporcional 125 px. Ações protegidas de salvar/ocultar e validação de imagem cobertas nos testes; não foi feito login novo nem alteração de credenciais. Carrinho, Checkout, ProductDetail, cards e regras de frete permanecem sem alterações. Apenas avisos preexistentes de pnpm/chunks/jspdf no build.

## Selo automático de Frete Grátis no bloco de Tags dos cards
- [x] Exibir PNG original junto às tags quando frete grátis local ou transportadoras estiver ativo, respeitando a posição cadastrada e sem alterar preços/cálculos.
- [x] Validar produto elegível/não elegível, ausência de tags, posições e imagem na Home.
- [x] Executar check e build uma vez cada, sequencialmente, aprovados; preparar checkpoint publicável.

O ProductTagBadges usa o JSON freeShippingRules já persistido pelos interruptores do Admin e aceita também flags explícitos freeShippingLocalEnabled/freeShippingCarrierEnabled. O selo aparece no mesmo container das tags, inclusive sem tags manuais, com h-6 sm:h-7 w-auto object-contain drop-shadow-sm e limite de largura para não escapar do bloco. Posições e estilos das tags mantidos, assim como o zoom interno da imagem e todos os preços. Três SELECTs de listagens passaram a incluir somente freeShippingRules para exibição consistente no catálogo, sem modificar dados ou cálculos.

Validação: 19 testes renderizando o componente real aprovados (local, transportadoras, flags SQL, desativação, tags vazias/inválidas, seis posições, mesmo container e contratos dos dados). Na Home real, a Lona apresentou imagem carregada junto da tag Destaque no canto superior direito; Cartão sem regra ativa não apresentou selo. Medição desktop: selo 77 × 28 px, object-contain. pnpm check seguido de pnpm build executados uma única vez cada e aprovados; git diff --check aprovado. Apenas avisos preexistentes de pnpm/chunks/jspdf. Nenhuma alteração em carrinho, Checkout, ProductDetail, regras de frete ou layout de preços.

## Selo de Frete Grátis no rodapé dos cards
- [x] Mover somente o selo PNG para junto de Ver opções: lado a lado no desktop e empilhado no mobile; manter tags manuais e preços intactos.
- [x] Reservar a mesma altura de rodapé e manter botão centralizado nos produtos sem frete grátis.
- [x] Atualizar testes, conferir interface e executar check/build uma vez cada sequencialmente; preparar checkpoint publicável.

ProductCardFooter reutiliza o mesmo PNG e a elegibilidade visual anterior, sem alterar regras de frete. Desktop: selo à esquerda e botão à direita, ambos com centro vertical em 703,78125 px; o botão do card sem selo possui exatamente o mesmo centro. Cards comparados com altura idêntica de 381,25 px e rodapés de 48 px. Mobile de 390 px: captura real confirma selo centralizado acima de Ver opções, botão sem selo centralizado e botões nivelados entre os cards. Reserva de rodapé de 84 px no mobile; tags manuais seguem no topo nas mesmas seis posições e o container superior não possui PNG. Preços, cálculos, carrinho, Checkout, ProductDetail, CSS global e zoom das fotos não alterados nesta rodada.

Validação: 11 testes de renderização e contratos aprovados; pnpm check e pnpm build executados uma única vez cada, sequencialmente, aprovados (exit 0); git diff --check aprovado. Somente avisos preexistentes de pnpm, chunks grandes e jspdf no build.
