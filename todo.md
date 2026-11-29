
## Ajuste anterior — indicador de limites dimensionais da MOTO em Medidas
- [x] Exibir no configurador os limites máximos de largura e altura da MOTO quando cadastrados no produto.
- [x] Avisar quando as medidas informadas ultrapassarem largura ou altura e indicar que a MOTO não estará disponível.
- [x] Criar regressão estrutural, validar testes, pnpm check, build e diff.
- [x] Salvar checkpoint publicável.

### Validação anterior
Foram aprovados 24 testes direcionados, `pnpm check`, `pnpm build` e `git diff --check`. Os avisos do build são preexistentes e relacionados a chunks grandes e jspdf.

## Correção atual — Moto para produtos enroláveis e preço sincronizado
- [x] Para produtos enroláveis por m²/metro linear, validar apenas o menor lado individual (largura do rolo) contra Largura Máxima Moto e o peso total; ignorar Altura Máxima Moto.
- [x] Manter validação de altura para produtos rígidos/não enroláveis.
- [x] Remover dimensões fictícias do tooltip quando não houver medida variável e exibir as medidas reais quando houver.
- [x] Garantir que a modalidade Moto seja persistida com a cotação/preço da própria Moto, sem exibir Moto com preço de Carro.
- [x] Validar com regressões, pnpm check, pnpm build e checkpoint publicável.

### Validação atual
Foram aprovados 31 testes direcionados, incluindo a regra no Checkout, `pnpm check`, `pnpm build` e `git diff --check`. Os avisos do build são preexistentes e relacionados a chunks grandes e jspdf.
