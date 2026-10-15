# Diagnóstico de publicação — 15/10/2026

## Resultado da validação do fluxo de retirada

A regressão diretamente relacionada à troca das colunas `Retirado (Cliente)` e `Retirado (Terceiros)` pela coluna `Entregue` foi atualizada. A suíte focada passou com **15 testes**, incluindo:

- `financeiro-pagamentos-retirada-label.test.ts`
- `financeiro-pagamentos-retirada-ux.test.ts`
- `delivery-confirmation.test.ts`
- `delivery-report.test.ts`

Também passaram `pnpm check`, `git diff --check` e `pnpm build`. O bundle de produção iniciou corretamente com `NODE_ENV=production`.

## Suíte histórica completa

`pnpm test` ainda encontra falhas em testes legados de várias áreas não relacionadas a esta correção: orçamentos/PDF, catálogo e preços, segmentos, navegação antiga, pré-impressão/status de produção, integrações ERP e consultas dependentes de dados/tabelas de teste. A maior parte são asserções frágeis que procuram strings de implementações antigas; algumas falhas são de fixtures ou tabelas ausentes no banco de testes.

Essas falhas foram **documentadas, não mascaradas e não alteradas em massa**, porque atualizar expectativas não relacionadas apenas para obter um resultado verde poderia esconder regressões reais. Não há configuração de CI/deploy no repositório, e o `package.json` não possui `prepublish`, `prepare` ou script de deploy; o diagnóstico indica que a falha genérica de publicação deve ser distinguida do gate histórico de testes.
