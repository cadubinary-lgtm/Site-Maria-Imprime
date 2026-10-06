
## Correção — Restauração de snapshot com datas legadas
- [x] Inspecionar o snapshot real que apresentava falha
- [x] Identificar timestamps legados `criadoEm` e `atualizadoEm` fora da regra anterior
- [x] Reidratar qualquer timestamp ISO armazenado no snapshot antes do insert
- [x] Cobrir a reidratação funcionalmente em regressão
- [x] Validar TypeScript, testes, build, diff e snapshot real
- [x] Criar checkpoint WebDev (507f6f7c)

## Exclusão definitiva e dashboard de faturamento
- [x] Implementar confirmação por PIN e auditoria de destruição
- [x] Implementar queries e interface do dashboard de faturamento
- [x] Criar regressões focadas
- [x] Validar TypeScript, testes, build e diff
- [x] Criar checkpoint publicável (f9d536c5)

## CRM — tabelas fluidas sem truncamento
- [x] Remover ellipsis e max-width de Cliente, Contato e E-mail
- [x] Aplicar nowrap e rolagem horizontal na tabela
- [x] Validar TypeScript, testes, build e checkpoint (fd968438)
