
## Ajuste atual — aviso MOTO para CARRO e indicador de peso
- [x] Adicionar mensagem amigável no Checkout quando o frete mudar de MOTO para CARRO por excesso de peso.
- [x] Exibir no carrinho o peso total atual, o limite da MOTO e quanto falta para atingir o limite.
- [x] Criar regressões estruturais e validar testes, pnpm check, build e diff.
- [ ] Salvar checkpoint publicável.

### Validação
Foram aprovados 24 testes direcionados, `pnpm check`, `pnpm build` e `git diff --check`. Os avisos do build são preexistentes e relacionados a chunks grandes e jspdf.
