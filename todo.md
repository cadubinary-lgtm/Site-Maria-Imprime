
## Correções de refação e Status de Produção — em andamento
- [x] Impedir que um item em refação apareça simultaneamente em Pendente e Acabamento finalizado.
- [x] Reposicionar o botão Acabamento finalizado dentro do card do item.
- [x] Exibir a tag Reimpressão nos itens que retornaram da Pré-impressão.
- [x] Criar regressões, validar TypeScript/build e salvar checkpoint.

## Correção da tag Reimpressão no Status de Produção — em andamento
## Correção da tag Reimpressão no Status de Produção — concluída
- [x] Normalizar a identificação de itens refeitos no card de produção.
- [x] Preservar a exclusão de refações ativas da fila normal.
- [x] Criar regressão e validar TypeScript/build.

## Tag rosa sobre a imagem no Status de Produção — em andamento
## Tag rosa sobre a imagem no Status de Produção — concluída
- [x] Exibir Reimpressão sobre a prévia do item refeito.
- [x] Preservar a tag de status, filtros e fluxo atuais.
- [x] Validar regressão, TypeScript/build e salvar checkpoint.

## Padronização da tag no Status de Produção — em andamento
## Padronização da tag no Status de Produção — concluída
- [x] Exibir Reimpressão para qualquer estado de refação presente no card de produção.
- [x] Manter a nomenclatura Refazer Material na Pré-impressão e nos controles administrativos de refação.
- [x] Validar regressão, TypeScript/build e salvar checkpoint.

## Marca persistente de reimpressão no item — em andamento
## Marca persistente de reimpressão no item — concluída
- [x] Persistir no orderItem que o material entrou em refação.
- [x] Retornar essa marca nas queries de produção e renderizar Reimpressão no card.
- [x] Validar migração, regressão, TypeScript/build e salvar checkpoint.

## Isolamento da refação ativa no Status de Produção — em andamento
## Isolamento da refação ativa no Status de Produção — concluída
- [x] Não renderizar fallback de produção para pedidos que só possuem itens em refação.
- [x] Manter o pedido na seção Refazer Material / Pronto para iniciar a produção da Pré-impressão.
- [x] Criar regressão, validar TypeScript/build e salvar checkpoint.

## Exclusão da refação ativa da fila Pendente — em andamento
## Exclusão da refação ativa da fila Pendente — concluída
- [x] Exigir item produtivo nas queries da fila Status de Produção.
- [x] Preservar a elegibilidade de `refazendo_material`/`rework` na query da Pré-impressão.
- [x] Validar regressão, TypeScript/build e salvar checkpoint.

## Ciclos repetidos de refação — concluída
- [x] Preservar a marca de refação em cada novo ciclo até o reenvio explícito.
- [x] Impedir que status administrativo/global contorne a seção Refazer Material.
- [x] Adicionar regressão e validar TypeScript/build antes do checkpoint.

## Padronização visual dos controles de Pré-impressão — concluída
- [x] Aplicar borda cinza e texto preto a Salvar modelo e Enviar para o Cliente.
- [x] Aplicar estado ativo cinza escuro com texto branco aos dois botões.
- [x] Exibir Pronto para produção e botão Enviar em verde, sem alterar a lógica.
- [x] Validar todas as ocorrências compartilhadas, TypeScript/build e checkpoint.

## Correção do hover dos controles de Pré-impressão — concluída
- [x] Remover a cor persistente após o clique dos botões superiores.
- [x] Manter branco/cinza após clicar e cinza claro somente no hover.
- [x] Preservar o botão Enviar verde quando habilitado e validar sem regressão.

## Ações de produção em verde — concluída
- [x] Deixar o botão Enviar verde quando habilitado.
- [x] Deixar as confirmações Confirmar Produção verdes.
- [x] Preservar lógica, confirmações e demais estilos sem regressão.

## Revisão da edição visual do botão Enviar — concluída
- [x] Confirmar a cor verde no estado habilitado.
- [x] Preservar cinza no estado desabilitado após o envio.
- [x] Verificar diff e salvar checkpoint.

## Tag única de Reimpressão no Status de Produção — concluída
- [x] Remover a tag rosa sobreposta à imagem.
- [x] Manter apenas a tag amarela ao lado do status do item.
- [x] Validar sem alterar filtros ou lógica de reimpressão.

## Novo layout da etiqueta de expedição — concluída
- [x] Reorganizar a etiqueta em cabeçalho, tabela de informações, QR Code, checklist e arte aprovada.
- [x] Preservar dados dinâmicos de cliente, item, previsão, pagamento, entrega e reimpressão.
- [x] Validar geração térmica, regressões, TypeScript/build e checkpoint.

## Ajustes finais da etiqueta — concluída
- [x] Abreviar o checklist para PRONTO P/ RETIRADA.
- [x] Remover a linha horizontal duplicada na área inferior direita.
- [x] Validar a impressão sem regressão e salvar checkpoint.

## Compactação da área operacional da etiqueta — concluída
- [x] Reduzir QR Code e quadrinhos do checklist.
- [x] Fazer PRONTO P/ RETIRADA caber completamente na etiqueta.
- [x] Validar impressão, regressões, TypeScript/build e checkpoint.

## Lixeira de registros de estorno — concluída
- [x] Adicionar lixeira individual com confirmação obrigatória.
- [x] Restringir a exclusão no servidor exclusivamente ao Superadmin e registrar auditoria.
- [x] Atualizar a lista após exclusão, validar testes/TypeScript/build e salvar checkpoint.
