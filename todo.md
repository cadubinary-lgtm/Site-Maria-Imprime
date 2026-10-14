
# Continuidade — Fluxo de Caixa e Comissões

- [x] Exibir pedido, cliente e descrição nos lançamentos do Fluxo de Caixa
- [x] Adicionar busca rápida por pedido, cliente ou descrição
- [x] Reposicionar o título do período acima dos filtros
- [x] Adicionar forma de pagamento e observações à baixa de comissão
- [x] Gerar automaticamente saída no Fluxo de Caixa ao pagar comissão
- [x] Aplicar migração dos campos paymentMethod no banco
- [x] Validar TypeScript, regressões focadas, diff e build de produção

# Continuidade — Separação de logins por perfil

- [x] Manter /login exclusivo para clientes
- [x] Criar /vendedor/login com login comercial e ativação limpa de Vendas Loja
- [x] Criar /admin/login exclusivo e direcionar administradores para /admin/dashboard
- [x] Isolar sessões no backend e limpar cookies, localStorage e sessionStorage no logout
- [x] Validar 5 regressões, TypeScript, diff e build de produção

# Correção — Isolamento de Pré-Impressão e Status de Produção

- [x] Adicionar filtro de workflow na procedure `admin.getAllOrders`.
- [x] Aplicar filtro estrito de pré-impressão na página `/admin/pre-impressao`.
- [x] Aplicar filtro estrito de produção na página `/admin/status-producao`.
- [x] Adicionar teste de regressão do isolamento entre setores.
- [x] Executar TypeScript, testes, diff check e build de produção.
- [ ] Salvar checkpoint publicável.
