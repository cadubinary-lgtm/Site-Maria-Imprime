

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
