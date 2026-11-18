
## Rolagem ao resumo após aceitar termos — concluído
Ao aceitar os termos, quando `missingFields` contém apenas `terms`, o configurador fecha as etapas, abre o Resumo do pedido e rola suavemente para ele com compensação de 92px do cabeçalho. Se ainda houver pendências, o comportamento anterior é preservado. Teste direcionado com 6 casos, TypeScript, build e diff aprovados.
