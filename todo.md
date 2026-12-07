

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

## Correção em andamento — aplicar frete grátis ao valor efetivo
- [x] Fazer o custo efetivo do frete refletir a elegibilidade dinâmica já indicada pela barra de progresso.
- [x] Exibir valor original riscado e “Frete Grátis” quando houver desconto.
- [x] Validar CartSidePanel, CartPage, Checkout e ProductDetail com check/build e testes focados.
