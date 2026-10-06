
## Correção — Restauração de snapshot com timestamps
- [x] Identificar que datas do JSON chegavam como strings ao Drizzle
- [x] Reidratar campos de data para `Date` antes do insert transacional
- [x] Adicionar regressão específica para o erro `value.toISOString`
- [x] Validar TypeScript, testes, build e diff
- [ ] Criar checkpoint WebDev
