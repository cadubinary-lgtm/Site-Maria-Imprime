
## Exclusão de pedidos — cascata, faxina e auditoria
- [x] Auditar órfãos e obter autorização explícita para a limpeza destrutiva
- [x] Limpar os 7 pedidos na lixeira, 9 itens e 3 pagamentos órfãos identificados
- [x] Criar e aplicar a tabela de auditoria `deletedOrderAudits`
- [x] Substituir a exclusão da lista principal por exclusão em cascata com motivo obrigatório
- [x] Preservar restauração da lixeira legada e exclusão definitiva restrita ao superadmin
- [x] Criar a página e o item de menu `Pedidos Excluídos`
- [x] Validar TypeScript, regressões, build, diff, banco e preview visual
- [x] Criar checkpoint WebDev (c2a90232)
