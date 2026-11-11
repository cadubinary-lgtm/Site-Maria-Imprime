
## Previsão pós-compra e especificações sem Urgência — concluída
- [x] Remover Urgência apenas nas especificações de cliente, produção e expedição, preservando o pré-compra.
- [x] Trocar Prazo por Previsão nas telas pós-compra e calcular Para hoje, Amanhã ou data de dias úteis a partir da compra.
- [x] Propagar a data de compra às telas e etiquetas de expedição sem alterar o configurador.
- [x] Validar testes focados, TypeScript, build, diff check e inspeção responsiva.

## Etiqueta: previsão e espaçamento vertical — em andamento
- [x] Exibir `Previsão: Amanhã (11/11/26)` ou o valor dinâmico correspondente no lugar de prazo não informado.
- [x] Aumentar o espaçamento vertical das informações sem alterar QR Code, arte, moldura e dados existentes.
- [x] Criar regressão, validar TypeScript/build, inspecionar a etiqueta e salvar checkpoint.

## Fluxo QR Code de expedição — em andamento
- [x] Ocultar Pronto para retirada após a seleção e persistência do estado.
- [x] Tornar Em Transporte inativo no próximo escaneamento, como Entregue.
- [x] Restaurar o modal de confirmação obrigatório ao selecionar Entregue.
- [x] Criar regressões, validar TypeScript/build, inspecionar o fluxo e salvar checkpoint.

## Regra QR Code após retirada — em andamento
- [x] Manter o QR Code ativo em `pronto_retirada`.
- [x] Bloquear somente em `em_transporte` e `entregue`.
- [x] Atualizar regressão, validar TypeScript/build e salvar checkpoint.

## Confirmação de retirada e transporte — em andamento
- [x] Adicionar confirmação obrigatória antes de Pronto para retirada.
- [x] Adicionar confirmação obrigatória antes de Em transporte.
- [x] Preservar o protocolo obrigatório de Entregue e o bloqueio correto do QR Code.
- [x] Atualizar regressões, validar TypeScript/build e salvar checkpoint.

## Retorno da Pré-impressão após último envio — em andamento
- [x] Localizar o handler de envio do item na Pré-impressão.
- [x] Invalidar os dados e retornar à janela principal após concluir o último item do pedido.
- [x] Preservar o comportamento quando ainda houver itens do mesmo pedido.
- [x] Criar regressão, validar TypeScript/build e salvar checkpoint.

## Prévia aprovada no Status de Produção — em andamento
- [x] Identificar a fonte atual da miniatura e a consulta das versões de arte.
- [x] Usar a última versão aprovada no card de produção, mantendo o arquivo do cliente separado.
- [x] Cobrir múltiplas versões, validar TypeScript/build e salvar checkpoint.

## Retorno da Pré-impressão somente após o último item — concluída
- [x] Corrigir a origem explícita da Pré-impressão no link de abertura do detalhe.
- [x] Manter o operador no pedido enquanto houver outro item não enviado.
- [x] Retornar à fila principal após o envio do último item, com 18 testes, TypeScript, build e diff check aprovados.

## Imagem aprovada nos cards de Status de Produção — concluída
- [x] Corrigir a query canônica `getAllOrders` usada pela tela para retornar a última prévia aprovada por `orderItemId`.
- [x] Manter o arquivo bruto do cliente separado da imagem aprovada, inclusive na fila e na etiqueta.
- [x] Preservar o modal completo ao clicar na imagem: prévia ampliada, especificações, previsão e dados pós-compra.
- [x] Validar 19 testes focados, TypeScript, build de produção e `git diff --check`.

## Filas de etiquetas simultâneas — concluída
- [x] Manter Pendentes de Etiqueta visível ao abrir Já Impressos.
- [x] Organizar ações dos itens em uma coluna alinhada à direita.
- [x] Criar regressão, validar TypeScript/build, inspecionar a tela renderizada e salvar checkpoint.

## Visibilidade condicional de Já Impressos — concluída
- [x] Ocultar Já Impressos quando Pendentes de Etiqueta estiver selecionado.
- [x] Exibir Pendentes e Já Impressos juntos somente ao selecionar Já Impressos.
- [x] Atualizar regressão, validar TypeScript/build, inspecionar a tela renderizada e salvar checkpoint.
