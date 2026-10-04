# Checklist da tarefa atual

## Evolução de segurança — Expedição Mobile
- [x] Adicionar PIN individual e setor aos operadores administrativos
- [x] Criar auditoria de PIN, status e operador da expedição
- [x] Adicionar expiração configurável e embutir criação no token HMAC
- [x] Atualizar tela administrativa com operadores, expiração e histórico
- [x] Atualizar tela móvel para selecionar operador e validar PIN individual
- [x] Aplicar migrações, executar testes, TypeScript, build e checkpoint

Validações concluídas: `pnpm run check`, 12 testes focados, `pnpm run build`, `git diff --check`, verificação visual e confirmação da estrutura no banco.
