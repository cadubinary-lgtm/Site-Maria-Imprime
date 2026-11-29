
## Ajuste atual — indicador de limites dimensionais da MOTO em Medidas
- [x] Exibir no configurador os limites máximos de largura e altura da MOTO quando cadastrados no produto.
- [x] Avisar quando as medidas informadas ultrapassarem largura ou altura e indicar que a MOTO não estará disponível.
- [x] Criar regressão estrutural, validar testes, pnpm check, build e diff.
- [x] Salvar checkpoint publicável.

### Validação
Foram aprovados 24 testes direcionados, `pnpm check`, `pnpm build` e `git diff --check`. Os avisos do build são preexistentes e relacionados a chunks grandes e jspdf.
