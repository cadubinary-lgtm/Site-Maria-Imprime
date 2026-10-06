
## Correção — Sincronização independente entre itens e pedido geral
- [x] Produzir Item altera somente o OrderItem selecionado para Em Produção
- [x] O item produzido sai de Arte Final Aprovada e entra em Status de Produção como Pendente
- [x] Itens restantes continuam em Analisando ou na etapa original do próprio item
- [x] Consultas de Pré-Impressão, Produção e Expedição usam os estágios individuais, incluindo a elegibilidade por OrderItem
- [x] O status macro do cliente segue o menor progresso até todos os itens entrarem em produção
- [x] Adicionar regressão do fallback macro e atualizar testes de filas
- [x] Validar TypeScript, 26 testes focados, build, diff, dados reais e preview visual
- [x] Criar checkpoint WebDev (f361d33b)
