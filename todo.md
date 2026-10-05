
## Correção — Produção independente por item
- [x] Fazer o botão do item aprovado iniciar somente aquele item em produção
- [x] Manter o status global do pedido em análise enquanto houver itens pendentes
- [x] Exibir status individual de cada produto na área do cliente
- [x] Mostrar o botão verde consolidado apenas como ação final quando todas as artes estiverem aprovadas
- [x] Atualizar regressões e validar TypeScript, testes, build e interface; checkpoint pendente

Validação do pedido real `PD-1790954939073-845` (ID interno 3480001): os dois itens foram encontrados como `arte_final_aprovada`; o status atual ainda é `com_problemas`, portanto o botão consolidado permanece disponível. A nova ação individual normaliza o status global para `analisando` até o envio consolidado para produção.
