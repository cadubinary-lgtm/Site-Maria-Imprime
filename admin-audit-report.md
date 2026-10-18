# Auditoria do Painel Administrativo

**Projeto:** Gráfica Ponto Digital  
**Data da auditoria:** 18/10/2026  
**Escopo:** navegação, rotas, organização dos módulos, consistência estrutural e riscos de manutenção do painel administrativo.

## Resumo executivo

O painel possui uma base funcional ampla e uma suíte de regressão expressiva, mas a arquitetura de rotas e módulos administrativos cresceu por camadas. O principal risco atual não é falta de telas: é a existência de duas árvores de rotas praticamente idênticas e de dois conjuntos de módulos financeiros com nomenclaturas diferentes. Isso aumenta o custo de manutenção, facilita correções aplicadas somente em um ambiente e torna mais difícil determinar qual tela é a fonte oficial.

A auditoria encontrou **77 páginas em `client/src/pages/admin`**, **360 arquivos de teste em `server`** e uma navegação lateral já bastante abrangente. Não foi feita alteração de código nesta etapa; este documento consolida os achados objetivos e a ordem recomendada de execução.

## Achados prioritários

### P0 — Duplicação integral das árvores de rotas

O arquivo `client/src/App.tsx` contém duas árvores equivalentes: `AdminProtectedRoutesManus` e `AdminProtectedRoutes`. A maior parte das rotas administrativas aparece duas vezes, incluindo produtos, pedidos, clientes, logística, financeiro, fiscal e backoffice.

A duplicação é explicável pela diferença de autenticação entre preview Manus e domínio oficial, mas a lista de rotas está repetida manualmente. Qualquer inclusão, remoção ou correção de rota precisa ser replicada em dois blocos, criando risco de divergência.

**Recomendação:** extrair uma configuração única de rotas administrativas e reutilizá-la nos dois shells de autenticação. A configuração deve conter somente path, componente e metadados de acesso. A autenticação deve continuar separada.

**Critério de aceite:** uma única fonte de verdade para a lista de rotas; testes verificando que os dois ambientes expõem os mesmos paths.

### P0 — Financeiro legado e financeiro novo coexistem

Foram identificados dois grupos funcionais:

- legado: `GerenciadorFinanceiroDashboard`, `ContasReceber`, `ContasRecebidas`, `PagamentosRetirada`, `FluxoCaixa`, `RelatoriosFinanceiros`;
- novo: `FinanceiroDashboard`, `FinanceiroContasReceber`, `FinanceiroContasRecebidas`, `FinanceiroPagamentosRetirada`, `FinanceiroFluxoCaixa`, `FinanceiroRelatorios`.

Os dois grupos possuem rotas distintas (`/admin/gerenciador-financeiro/...` e `/admin/financeiro/...`), enquanto o menu atual aponta principalmente para o grupo novo. Isso pode gerar relatórios com regras diferentes, mutações duplicadas e confusão operacional sobre qual módulo deve receber manutenção.

**Recomendação:** declarar oficialmente o grupo novo como canônico, mapear cada tela legada para seu equivalente, migrar links internos e criar redirects compatíveis. Depois, remover componentes legados somente após um período de verificação.

**Critério de aceite:** cada operação financeira possui uma rota canônica, um componente principal e uma suíte de testes; rotas antigas redirecionam sem duplicar lógica.

### P1 — Páginas existentes sem integração aparente com o roteador

A comparação entre os arquivos de `client/src/pages/admin` e os imports/rotas de `App.tsx` encontrou estes arquivos sem importação aparente no roteador central:

- `AdminAbandonedCarts.tsx`
- `AdminPricingRules.tsx`
- `AdminProductAttributesLinkerV2.tsx`
- `SegmentsAdmin.tsx`

Isso não prova que todos estejam abandonados — alguns podem ser protótipos ou substituídos por telas ERP —, mas todos precisam de uma decisão explícita: integrar, substituir ou remover.

**Recomendação:** criar um inventário de status para cada arquivo (`canônico`, `legado`, `protótipo`, `não utilizado`) e impedir novos arquivos de página sem rota ou teste de navegação correspondente.

### P1 — Falta de contrato único para o menu

O menu está concentrado em `AdminLayout.tsx`, enquanto as rotas ficam em `App.tsx`. A auditoria não encontrou links do menu apontando para paths inexistentes, o que é positivo, mas a manutenção continua sujeita a divergência manual.

Há também grupos com escopo pouco claro para o operador, por exemplo:

- `FINANCEIRO` com subgrupo `Gerenciador Financeiro` e `Gestão Fiscal`;
- `RELATÓRIOS` contendo `Dashboards`, `ERP`, `Automação` e `Relatório de Entregas`;
- `CONFIGURAÇÕES DO SITE` e `BACKOFFICE` com itens de natureza administrativa diferente.

**Recomendação:** centralizar metadados de navegação — label, path, ícone, grupo, roles e badge — e derivar menu e testes de navegação dessa estrutura. Manter o botão de acesso ao painel administrativo no header público, conforme a diretriz do projeto.

### P1 — Consistência de saída e breadcrumbs

O projeto já possui páginas e links de retorno em vários fluxos, mas, pela quantidade de rotas de detalhe, impressão, edição e configurações, o padrão deve ser formalizado. Toda página interna deve oferecer pelo menos um destes caminhos:

1. breadcrumb com grupo e página atual;
2. botão `Voltar para ...` com destino determinístico;
3. link de retorno ao dashboard do módulo.

**Recomendação:** criar um componente compartilhado `AdminPageHeader` com título, breadcrumb, ação principal, ação de retorno e estado de carregamento. Aplicar primeiro em páginas de detalhe, impressão e configuração.

## Achados de qualidade e manutenção

### TODOs de integração ainda presentes

A busca encontrou TODOs relevantes em `server/db-financial.ts` e `server/db-automation.ts`, incluindo cálculo de custos, WhatsApp, e-mail, SMS e notificações. Eles devem ser classificados como:

- funcionalidade deliberadamente simulada;
- integração planejada;
- integração quebrada ou incompleta.

O risco é a interface apresentar uma ação aparentemente disponível enquanto o backend ainda registra somente um placeholder.

### Uso elevado de `any`

Há uso recorrente de `as any` em páginas administrativas, banco e routers. Isso reduz a capacidade do TypeScript de detectar divergência entre contratos tRPC, schema e componentes. O problema é especialmente sensível em status de pedidos, dados financeiros, clientes e variações.

**Plano recomendado:** começar por contratos de maior risco — `orders`, `customers`, `payments`, `delivery protocol` e `quotations` — e substituir gradualmente casts por tipos derivados do Drizzle/tRPC.

### Persistência local dispersa

Há vários usos de `localStorage` para filtros, rascunhos, CEP e templates. A persistência é útil, porém as chaves e formatos precisam de um pequeno contrato comum, com versão e namespace por módulo. Isso evita colisão, dados antigos incompatíveis e filtros reaparecendo em páginas diferentes.

## Priorização de melhorias UX

### Quick wins de baixo risco

- Aplicar `AdminPageHeader` e retorno consistente nas páginas sem escape claro.
- Padronizar estados vazios: mensagem, ação primária e explicação do próximo passo.
- Padronizar loading, erro e botão de atualização em tabelas administrativas.
- Mostrar contador de resultados em todas as listagens, mantendo filtros visíveis.
- Garantir que todas as ações destrutivas tenham confirmação contextual e feedback de sucesso/erro.
- Adicionar `aria-label`, foco visível e navegação por teclado às tabelas, filtros e cards clicáveis.

### Melhorias de médio prazo

- Criar componentes compartilhados para KPI cards, filtros, tabelas, modais de edição e cabeçalhos.
- Consolidar máscaras e normalização em um único adaptador de formulário.
- Definir uma máquina de estados documentada para o fluxo do pedido, pré-impressão, produção, entrega e financeiro.
- Criar testes de contrato para garantir que as listas de Pré-Impressão e Status de Produção nunca misturem setores.
- Adicionar testes de integração para conversão orçamento → pedido e exclusão pedido → limpeza do orçamento.

### Melhorias estruturais

- Extrair rotas administrativas para configuração única.
- Consolidar o financeiro novo e aposentar o legado com redirects.
- Separar routers por domínio: `orders`, `customers`, `finance`, `production`, `logistics`, `quotations` e `admin`.
- Adotar tipos de domínio para status, filtros e protocolos, removendo `any` dos fluxos críticos.
- Criar observabilidade mínima: log estruturado, correlação por pedido e auditoria para operações financeiras e de entrega.

## Plano sugerido de execução

### Fase 1 — Segurança de navegação e regressão

1. Extrair a configuração única de rotas.
2. Criar teste que compara paths nos dois ambientes de autenticação.
3. Adicionar breadcrumbs/retorno nas páginas críticas.
4. Confirmar que o header público mantém o acesso ao painel administrativo.

### Fase 2 — Unificação financeira

1. Mapear telas e procedimentos equivalentes.
2. Definir o módulo novo como canônico.
3. Redirecionar rotas legadas.
4. Consolidar testes e eliminar regras duplicadas.

### Fase 3 — Componentes compartilhados

1. `AdminPageHeader`.
2. `DashboardKpiCard`.
3. `AdminTableState` para loading/erro/vazio/contador.
4. `FilterBar` com persistência versionada.
5. Modal de edição e confirmação destrutiva padronizados.

### Fase 4 — Tipagem e domínio

1. Tipar status e transições de pedidos.
2. Tipar protocolo de entrega e auditoria.
3. Tipar cliente unificado e documentos normalizados.
4. Reduzir `as any` nos módulos críticos.

## Checklist para a próxima implementação

- [ ] Rotas únicas extraídas de `App.tsx`.
- [ ] Menu derivado da mesma configuração de rotas.
- [ ] Financeiro canônico definido e rotas legadas redirecionadas.
- [ ] Quatro páginas órfãs classificadas.
- [ ] Breadcrumb/retorno aplicado a detalhes, impressão e configurações.
- [ ] Componentes de KPI, filtros, tabela e estados vazios compartilhados.
- [ ] Testes de isolamento Pré-Impressão/Produção.
- [ ] Testes de integridade orçamento/pedido.
- [ ] TODOs de integração classificados.
- [ ] Redução inicial de `any` nos fluxos financeiro, cliente e pedido.

## Conclusão

O sistema já tem cobertura e funcionalidades suficientes para sustentar uma operação profissional. O próximo ganho mais importante não é adicionar novas telas, e sim reduzir duplicação arquitetural e tornar explícita a fonte oficial de cada módulo. A ordem recomendada é: **rotas únicas → financeiro canônico → componentes compartilhados → tipagem dos fluxos críticos**. Isso diminui regressões e torna as próximas melhorias de UX mais rápidas e consistentes.
