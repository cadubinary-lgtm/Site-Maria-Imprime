
# Cadastro novo sem barreira de ativação

- [x] Marcar novos cadastros como ativos, criar sessão automática e manter o e-mail de boas-vindas não bloqueante.
- [x] Remover a barreira de emailVerified no login, atualizar regressões e validar TypeScript, testes, diff check e build.
- [x] Salvar checkpoint.

# Máscaras e CEP automático no cadastro

- [x] Restaurar máscaras dinâmicas de telefone e CPF/CNPJ.
- [x] Consultar o ViaCEP automaticamente ao completar 8 dígitos e preencher o endereço.
- [x] Atualizar regressões e validar TypeScript, testes, diff check e build.
- [x] Salvar checkpoint.

# Validação e reutilização de dados no Checkout

- [x] Exibir mensagem visual quando o CEP não for encontrado.
- [x] Validar visualmente CPF/CNPJ inválido no cadastro.
- [x] Aplicar máscaras e busca automática de CEP no Checkout.
- [x] Salvar checkpoint após regressões, TypeScript, testes, diff check e build concluídos.

# Trava de duplicidade na unificação de clientes

- [x] Garantir busca por e-mail ou CPF/CNPJ no CRM e nas contas.
- [x] Atualizar o registro encontrado com os dados novos sem criar cliente duplicado.
- [x] Cobrir e-mail igual com CPF novo e CPF igual com e-mail novo em regressões.
- [x] Validar TypeScript, testes, diff check, build e salvar checkpoint.

# Fluxo de cadastro sem bloqueio e merge seguro

- [x] Garantir merge por e-mail ou CPF/CNPJ sem criar cliente duplicado.
- [x] Manter máscaras e normalização de CPF/CNPJ e telefone no cadastro e no painel.
- [x] Criar sessão imediata e marcar novos cadastros/unificações como verificados.
- [x] Atualizar o e-mail de boas-vindas para mensagem informativa e acesso à loja.
- [x] Validar TypeScript, testes, diff check, build e salvar checkpoint.
