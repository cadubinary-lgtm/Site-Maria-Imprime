
## Correção atual — MOTO bloqueada com carrinho misto de 1,50 kg
- [x] Remover a filtragem global por quantidade do endpoint de cotação local; manter peso e elegibilidade específica por produto no frontend.
- [x] Adicionar teste de regressão para impedir a trava global por quantidade em carrinhos mistos abaixo do limite de peso da MOTO.
- [x] Executar testes direcionados, pnpm check, pnpm build, revisar diff e salvar checkpoint publicável.

### Validação
- 24 testes direcionados aprovados.
- `pnpm check` aprovado.
- `pnpm build` aprovado; permanecem somente avisos preexistentes de chunks grandes e jspdf.
- `git diff --check` aprovado.
