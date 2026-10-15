
# Correção — Coluna Entregue em Pagamentos na Retirada

- [x] Remover Retirado (Cliente) e Retirado (Terceiros) dos filtros e colunas.
- [x] Adicionar coluna e filtro Entregue.
- [x] Garantir que o modal confirme e envie status Entregue.
- [x] Garantir que o backend preserve pedidos Entregues na consulta e mova o card após confirmar.
- [x] Validar TypeScript, testes focados, diff check e build de produção.
- [x] Salvar checkpoint.

# Protocolo e contador no card Entregue

- [x] Exibir botão “Ver Protocolo” somente quando houver protocolo salvo.
- [x] Abrir modal com tipo, responsável, CPF, relação e data/hora.
- [x] Retornar o protocolo parseado pelo backend financeiro.
- [x] Manter o contador da coluna Entregue no cabeçalho.
- [x] Validar TypeScript, 10 testes focados, diff check e build de produção.
- [x] Salvar checkpoint.

# Desbloqueio de publicação — regressões do fluxo de retirada

- [x] Atualizar somente as expectativas legadas diretamente afetadas pela troca para a coluna Entregue.
- [x] Validar a suíte focada e o build de produção.
- [x] Documentar falhas históricas não relacionadas sem mascará-las.
- [x] Salvar checkpoint para nova tentativa de publicação.

# Auditoria de entrega — operador

- [x] Persistir o operador autenticado no protocolo de entrega.
- [x] Atualizar rótulos e estilo do protocolo em card, modal, detalhe e relatório.
- [x] Validar testes, TypeScript, diff check e build.
- [x] Salvar checkpoint.
