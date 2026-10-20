# Organização das tabelas de clientes e pedidos

- [x] Remover tags de categoria dos nomes e tornar a tabela de preços somente texto.
- [x] Exibir o último login do cliente na tabela Todos os Pedidos.
- [x] Salvar checkpoint após regressões, TypeScript, testes, diff check e build concluídos.

# Rótulo textual antes do nome do cliente

- [x] Substituir a tag colorida por “Tipo de cliente: Nome”, em texto preto e sem retângulo.
- [x] Validar TypeScript, regressões, diff check e build de produção.
- [x] Salvar checkpoint.

# Posição do ranking de clientes

- [x] Mover o ranking de 30 clientes para logo abaixo do Card de Clientes, como bloco independente.
- [x] Disponibilizar o ranking também nas visões por tipo, sem alterar os filtros existentes.
- [x] Salvar checkpoint após regressão, TypeScript, testes, diff check e build concluídos.

# Fase 1 — Segurança de navegação e regressão

- [x] Extrair configuração única de rotas administrativas do App.tsx.
- [x] Criar teste de paridade dos paths nos shells Manus e domínio oficial.
- [x] Criar componente compartilhado de cabeçalho/breadcrumb/retorno.
- [x] Aplicar navegação consistente nas páginas administrativas críticas.
- [x] Executar TypeScript, testes focados, diff check e build.
- [x] Salvar checkpoint publicável.

# Fase 2 — Unificação financeira

- [x] Declarar o grupo financeiro novo como módulo canônico.
- [x] Criar redirects das rotas legadas para as equivalentes canônicas.
- [x] Atualizar navegação de retorno e contratos de rota sem alterar a organização do menu.
- [x] Consolidar testes de rotas e eliminar expectativas duplicadas de runtime.
- [x] Executar TypeScript, testes financeiros focados, diff check e build.
- [x] Salvar checkpoint publicável.

# Fase 3 — Componentes compartilhados

- [x] Consolidar AdminPageHeader com breadcrumbs e retorno consistente.
- [x] Criar DashboardKpiCard com número grande acima da descrição.
- [x] Criar AdminTableState para loading, erro, vazio e contador.
- [x] Criar FilterBar com persistência de URL versionada.
- [x] Aplicar os componentes de referência ao Dashboard Admin.
- [x] Executar TypeScript, regressões, diff check e build.
- [x] Salvar checkpoint publicável.

# Controle de acesso por cargo e operadores mobile

- [x] Impedir que vendedores apareçam ou consultem as listagens de backoffice.
- [x] Unificar Administradores e Permissões em uma tela canônica; redirecionar /admin/usuarios.
- [x] Restringir exclusão de Superadmin ao criador original de ID 1.
- [x] Adicionar criação, edição, exclusão e configuração de PIN/setor na Expedição Interna.
- [x] Filtrar a Expedição Interna para perfis de produção ou com acesso mobile.
- [x] Executar TypeScript, regressões, diff check e build de produção.

# Separação de responsabilidades por operador

- [x] Separar administradores, vendedores e operadores de produção nas listagens e formulários.
- [x] Aplicar escopo padrão de menu para produção e bloquear acesso direto a rotas fora do setor.
- [x] Garantir que apenas produção apareça na Expedição Interna.
- [x] Criar regressões de segregação de cargos e validar build.
- [x] Salvar checkpoint publicável.

# Diretórios separados de Administradores e Operadores

- [x] Remover o submenu Usuários, renomear SISTEMA para GESTÃO DE ACESSOS e adicionar Operadores.
- [x] Criar a página /admin/operadores clonada do visual administrativo, com criação, edição, permissões e exclusão.
- [x] Restringir Administradores a accountScope=administrator e Operadores a accountScope=operator.
- [x] Remover Superadmin do seletor de Operadores; permitir somente Produção e Admin.
- [x] Isolar auditoria de expedição para QR Code e ações de fábrica; manter logs web em BACKOFFICE > Logs de Auditoria.
- [x] Executar migração, TypeScript, regressões, diff check e build de produção.
- [x] Salvar checkpoint publicável.

# Correção de autenticação e Expedição Mobile

- [x] Separar a unicidade de e-mail por escopo de conta sem misturar administradores e operadores.
- [x] Fazer o login identificar o escopo correto e carregar accountScope na sessão.
- [x] Garantir que operadores de produção com PIN apareçam e sejam aceitos na Expedição.
- [x] Permitir definir PIN no cadastro de operador e manter produção/acabamento/expedição acessíveis ao mobile.
- [x] Criar regressões, aplicar migração, validar TypeScript e build.
- [x] Salvar checkpoint publicável.

# Diretórios Operador Admin e Operador Mobile

- [x] Renomear a página atual para Operador Admin e remover PIN mobile do cadastro administrativo.
- [x] Criar a página Operador Mobile vinculada aos operadores da Expedição Interna.
- [x] Separar queries, mutações e permissões por role, mantendo o histórico de auditoria na Expedição.
- [x] Executar teste real de criação, listagem no QR Code e entrada na Expedição.
- [x] Validar TypeScript, regressões, build e checkpoint.

# Cadastro Mobile sem senha redundante

- [x] Remover o campo de senha dos formulários Operador Mobile e Expedição Interna.
- [x] Manter a senha obrigatória apenas para perfis administrativos.
- [x] Preservar hash aleatório interno para operadores Mobile sem criar credencial utilizável.
- [x] Validar criação sem senha, aparição no QR Code, PIN e build de produção.

# Entrada do Operador Admin com permissões restritas

- [x] Redirecionar /admin e /admin/dashboard para a primeira tela autorizada.
- [x] Bloquear rotas administrativas fora dos módulos selecionados no perfil Admin.
- [x] Criar regressão para perfil com apenas LINHA_PRODUCAO.
- [x] Validar TypeScript, testes e build.
- [x] Salvar checkpoint publicável.

# Login do Operador Admin

- [x] Permitir autenticação de role admin nos escopos administrativo e operacional.
- [x] Manter Operador Mobile fora do login web e preservar o login Superadmin.
- [x] Criar regressão para credenciais do Operador Admin.
- [x] Validar TypeScript, testes e build.
- [x] Salvar checkpoint publicável.

# Modal de Operadores e Configurações do Site

- [x] Aumentar a altura dos modais Novo Operador e Editar Operador para 90vh, com rolagem interna das permissões.
- [x] Adicionar Configurações do Site à árvore de permissões do Operador Admin.
- [x] Conectar a permissão ao menu e ao guard das rotas, aceitando grupo ou subpermissão.
- [x] Criar regressão, validar TypeScript, testes focados, diff check e build.
- [x] Salvar checkpoint publicável.

# Fluxo de produção por item e comunicação

- [x] Filtrar Pré-impressão e Status de Produção por itens em seus estágios reais.
- [x] Manter pedido misto na fila quando apenas um item está em produção.
- [x] Avançar Pendente, Impresso e Acabamento Finalizado com mutação vinculada ao orderItemId.
- [x] Direcionar Enviar Prova para o WhatsApp do cliente com telefone real e fallback de validação.
- [x] Deixar o histórico de cada item recolhido por padrão, expandindo somente por ação explícita.
- [x] Validar TypeScript, regressões focadas, diff check e build de produção.
- [x] Salvar checkpoint publicável.

# Sessão do cliente após finalização do checkout

- [x] Revalidar a sessão customer_session após a criação do pedido.
- [x] Garantir que o cabeçalho mostre o cliente logado na confirmação e nas compras seguintes.
- [x] Criar regressão para impedir logout visual após checkout.
- [x] Validar TypeScript, testes, diff check e build.
- [x] Salvar checkpoint publicável.


# Reorganização da navegação administrativa

- [x] Renomear grupos comerciais, clientes, relatórios e meios de pagamento.
- [x] Mover Vendedores para Gestão de Acessos, Comissões para Gerenciador Financeiro e Pedidos Excluídos para Comercial / Vendas.
- [x] Preservar chaves de permissão, rotas e posição da rolagem da sidebar.
- [x] Atualizar regressões, validar TypeScript, testes e build.
- [x] Salvar checkpoint publicável.
