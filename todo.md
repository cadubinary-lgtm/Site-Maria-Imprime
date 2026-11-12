## Numeração pública sequencial O.S. — concluída
- [x] Reservar números em contador transacional com lock, mantendo o ID técnico dos pedidos.
- [x] Gerar o padrão O.S. 0001, O.S. 0002 e aplicar a mesma regra no checkout, vendas e conversão de orçamento.
- [x] Renumerar os pedidos existentes cronologicamente e atualizar snapshots financeiros/comerciais vinculados.
- [x] Propagar o número público para buscas, O.S., etiquetas, painel e rastreamento sem alterar URLs técnicas.
- [x] Validar banco, regressões, TypeScript/build e diff.

## Ajuste do início da sequência para O.S. 1001 — concluída
- [x] Alterar o contador transacional e os fallbacks para 1001.
- [x] Renumerar pedidos existentes e snapshots vinculados mantendo a ordem cronológica.
- [x] Validar regressões, TypeScript/build, banco e checkpoint.

## Filtro Hoje em Gerenciamento de Pedidos — concluída
- [x] Adicionar o botão Hoje mantendo o estilo dos demais períodos.
- [x] Filtrar pedidos criados no dia atual usando o fuso America/Sao_Paulo.
- [x] Criar regressão e validar TypeScript, build e diff.

## Medidas do configurador de Novo Orçamento — concluída
- [x] Exibir largura/altura somente para produtos cobrados por m²; metro linear mantém apenas a largura.
- [x] Ocultar medidas no formulário e no resumo de pacotes/unidades.
- [x] Preservar variações, opções, limites dimensionais e cálculo conforme o produto cadastrado.
- [x] Criar regressão e validar TypeScript, build e diff.
