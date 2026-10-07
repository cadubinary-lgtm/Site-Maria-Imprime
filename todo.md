
## CRM — ordenação e autonomia
- [x] Ordenar listagens por nome de A a Z no backend
- [x] Remover rolagem interna e ampliar blocos brancos
- [x] Manter edição da central geral no próprio contexto
- [x] Restaurar dropdown vertical de ações
- [x] Validar TypeScript, testes, build e diff

## Pedidos Excluídos — layout amplo
- [x] Ampliar os containers de filtros e histórico
- [x] Distribuir filtros e tabela sem alterar funcionalidades
- [x] Atualizar regressão, validar build e criar checkpoint

## Dashboard de Vendas — cards e rotas
- [x] Substituir o topo por cinco cards em uma fileira ampla
- [x] Corrigir contadores e links para as páginas correspondentes
- [x] Atualizar regressões, validar build e criar checkpoint

## CRM — segregação estrita por perfil
- [x] Impedir mistura de contas por e-mail entre fontes do CRM
- [x] Aplicar WHERE rígido nas listagens de site, agência, revendedor e balcão
- [x] Criar regressões e validar build/checkpoint

## CRM e Dashboard — ações, filtro de site e cards locais
- [x] Exibir ações do CRM abertas horizontalmente por padrão e permitir recolhimento pela seta
- [x] Restringir Clientes Site apenas às contas criadas na loja virtual
- [x] Conectar os cinco cards do Dashboard de Vendas ao filtro local da tabela
- [x] Atualizar regressões, validar build e criar checkpoint

## Remoção controlada — Gerenciar Atributos
- [x] Remover página frontend, rota e item de menu de Gerenciar Atributos
- [x] Preservar schema, migrações, tabelas e mecanismos de atributos de produtos
- [x] Criar regressão e validar TypeScript, build e checkpoint

## Correção — acesso à central de variações
- [x] Restaurar o atalho Gerenciar Variações no menu Produtos
- [x] Confirmar rota e formulário de variações preservados
- [x] Validar e criar checkpoint corretivo

## Variações — vínculo individual por opção
- [x] Criar tabela de junção produto–opção por IDs com chaves únicas e cascata
- [x] Migrar vínculos legados sem duplicar tipos ou textos de variação
- [x] Refatorar queries e procedures para selecionar opções globais por produto
- [x] Substituir vínculo de grupo por checkboxes reativos por produto no painel
- [x] Validar renomeação e exclusão global, executar migração, testes, build e checkpoint

## Variações — cópia de configuração entre produtos
- [x] Criar procedure administrativa para replicar opções por IDs em lote
- [x] Substituir com segurança os vínculos dos produtos de destino
- [x] Adicionar modal com busca e seleção múltipla de produtos
- [x] Exibir toast de sucesso, revalidar destinos e validar build/checkpoint

## Variações — colunas globais amplas e reativas
- [x] Reorganizar a tela em Segmentos, Produtos, Comunicação Visual e Offset
- [x] Manter checkboxes diretamente nos accordions globais de cada coluna
- [x] Remover o painel central duplicado sem alterar os vínculos por IDs
- [x] Validar troca reativa de produto, testes, build e checkpoint

## Correção — estrutura de Gerenciar Variações
- [x] Remover completamente o bloco Outras variações globais
- [x] Restaurar Variações do Produto como resumo de opções ativas
- [x] Preservar checkboxes apenas nos accordions globais de Comunicação Visual e Offset
- [x] Validar layout, testes, build e checkpoint

## Variações — cinco colunas horizontais de operação
- [x] Alinhar Segmentos, Produtos, Resumo, Comunicação Visual e Offset em uma fileira única
- [x] Conter a rolagem apenas dentro dos blocos de lista e accordions
- [x] Remover duplicidade do botão de salvar no rodapé sem alterar a lógica por ID
- [x] Atualizar regressões, validar interface, build e checkpoint

## Variações — refinamento de proporção e resumo
- [x] Reequilibrar as cinco colunas, ampliando Produtos e Resumo
- [x] Converter o resumo em lista vertical preta sem badges ou fundo rosa
- [x] Padronizar contador com ícone e a cor do botão Salvar opções
- [x] Atualizar regressões, validar visualmente, build e checkpoint

## Correção — ciclo de atualização em Gerenciar Variações
- [x] Estabilizar o fallback da query de opções vinculadas
- [x] Evitar setState quando a seleção carregada não mudou
- [x] Cobrir a sincronização por regressão, validar build e criar checkpoint

## Correção final — proporções e contador de variações
- [x] Redistribuir o grid com mais espaço para Produtos e Resumo
- [x] Limitar proporcionalmente Comunicação Visual e Offset
- [x] Trocar o contador rosa por indicador neutro com ícone correspondente
- [x] Validar visualmente, executar build e criar checkpoint

## Variações — alinhamento vertical dos cinco painéis
- [x] Aplicar altura externa idêntica aos cinco blocos
- [x] Padronizar a altura dos cinco cabeçalhos para alinhar as áreas internas
- [x] Validar visualmente, executar build e criar checkpoint

## Variações — cinco colunas iguais
- [x] Aplicar grid 1/5 com largura idêntica aos cinco painéis
- [x] Atualizar regressão, validar build e captura visual
- [x] Criar checkpoint da alteração (9b4072af)

## Variações — exclusão rápida no resumo
- [x] Adicionar exclusão individual por vínculo no backend
- [x] Mostrar lixeira no resumo e atualizar checks sem recarregar
- [x] Validar testes, build, captura visual e checkpoint

## Correção — exclusão por produto, grupo e opção
- [x] Auditar schema, helper e mutação atuais
- [x] Exigir product_id, group_id e variation_id no DELETE
- [x] Atualizar frontend, regressões e build/checkpoint (d3353a3f)

## Correção adicional — exclusão de uma única opção
- [x] Validar no servidor que produto, grupo e opção formam um vínculo existente
- [x] Retornar ao cliente a lista remanescente exata após o DELETE atômico
- [x] Atualizar o cache local pelo retorno da mutação, sem corrida de revalidação
- [x] Restaurar os cinco vínculos de papel removidos do Cartão de Visita
- [x] Cobrir regressão, validar build e criar checkpoint

## Gerenciar Variações — salvamento automático por checkbox
- [x] Criar mutação atômica para adicionar/remover uma opção individual por produto
- [x] Remover o botão Salvar opções e disparar autosave ao marcar/desmarcar
- [x] Exibir indicador discreto Salvando/Alterações salvas com tratamento de erro
- [x] Atualizar regressões, validar TypeScript, build e checkpoint

## Gerenciar Variações — clareza do botão de cópia
- [x] Exibir o rótulo completo Copiar Variação do Produto sem truncamento
- [x] Preservar busca, seleção em lote e botão Selecionar todos no modal
- [x] Atualizar regressão, validar interface, build e checkpoint

## Gerenciar Variações — ordenação em duas camadas
- [x] Persistir ordem de grupos por produto e ordem de opções nos vínculos
- [x] Adicionar drag-and-drop otimista para grupos e opções do resumo
- [x] Criar mutações, migração e regressões de ordenação
- [x] Validar interface, TypeScript, testes, build e checkpoint

## Gerenciar Variações — separação visual do resumo
- [x] Adicionar faixa cinza discreta atrás de cada grupo de variações
- [x] Preservar drag-and-drop, lixeira e layout atual
- [x] Validar TypeScript, regressão, build, captura visual e checkpoint

## Homepage — ordem dos segmentos no acesso rápido
- [x] Ordenar a query pública pelos campos persistidos de posição
- [x] Cobrir a regressão para evitar retorno à ordem de criação
- [x] Validar TypeScript, testes, build, captura visual e checkpoint
