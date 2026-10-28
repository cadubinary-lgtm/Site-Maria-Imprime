# Refinamento visual dos cards de Status de Produção
- [x] Remover cabeçalhos, tag macro e texto redundante da prévia.
- [x] Ampliar cada card e posicionar o nome do produto abaixo da imagem.
- [x] Manter o botão de avanço amplo e legível sem alterar o fluxo.
- [x] Validar testes, TypeScript, build e diff check.
- [x] Salvar checkpoint publicável.

# Ordem dos cards por estágio de produção
- [x] Ordenar os itens de cada pedido por Pendente, Impresso e Acabamento Finalizado.
- [x] Criar regressão estrutural da ordem sem alterar as mutações.
- [x] Validar TypeScript, testes e build.
- [x] Salvar checkpoint publicável.

# Correção do Acesso do Vendedor
- [x] Corrigir a seleção de role no login comercial para aceitar contas seller ativas.
- [x] Criar regressão para vendedor válido e manter Operador Mobile bloqueado no login web.
- [x] Validar TypeScript, testes, diff check e build.
- [in_progress] Salvar checkpoint publicável.
# Novo Produto — Dimensões por tipo de cobrança
- [x] Exibir quatro dimensões em Unidade e m².
- [x] Exibir somente Largura Mínima em Metro Linear.
- [x] Ocultar todas as dimensões em Pacote.
- [x] Preservar estado, payload, cálculo e backend existentes.
- [x] Criar regressão, validar TypeScript, diff check e build de produção.
- [in_progress] Salvar checkpoint publicável.
# Especificações Técnicas — textarea autoexpansível
- [x] Substituir o input por textarea no painel administrativo.
- [x] Expandir a altura automaticamente conforme o conteúdo.
- [x] Preservar `spec.label` e as quebras de linha `\\n` sem alterar a lógica pública.
- [in_progress] Validar TypeScript, regressão, build e checkpoint.
# Especificações Técnicas no cadastro de Novo Produto
- [x] Aplicar textarea autoexpansível também ao formulário de criação.
- [x] Preservar quebras de linha e lógica de renderização pública.
- [x] Validar TypeScript, regressão e build.
- [in_progress] Salvar checkpoint publicável.

# Sincronização de Gerenciar Variações em produção
- [x] Comparar versão publicada, sessão administrativa, chamadas tRPC e estados de carregamento.
- [x] Verificar schema/migrações e dados das tabelas de variações no banco principal.
- [x] Corrigir o gate de autenticação sem alterar o layout ou a lógica de vínculos.
- [x] Criar regressão, validar TypeScript/testes/build e salvar checkpoint.

Diagnóstico: `adminVariations` usava `adminProcedure` (somente Manus OAuth), enquanto o site oficial autentica o painel pelo cookie próprio `admin_session`. As consultas administrativas retornavam 401 no domínio publicado. O router agora usa `adminAnyProcedure`, já adotado pelas demais rotas do painel, aceitando a sessão própria e preservando o fallback OAuth; o componente também exibe erro e retry em vez de permanecer em loading.

# Compressão automática de imagens no cadastro de produtos
- [x] Localizar os uploads de Novo Produto e Editar Produto e o limite atual de 2MB.
- [x] Centralizar compressão client-side com preservação de proporção e conversão segura para JPEG.
- [x] Aplicar o mesmo fluxo de otimização antes do upload nas duas telas e nos drops da foto principal/galeria.
- [x] Criar regressão, validar TypeScript, testes, build e checkpoint.

# Campos do Novo Produto sem valores padrão
- [x] Remover defaults de preços, acréscimos e dimensões do estado inicial.
- [x] Limpar os campos ao selecionar Unidade, m², Metro Linear ou Pacote.
- [x] Remover placeholders numéricos ativos dos campos do configurador.
- [x] Atualizar regressões; TypeScript, 16 testes, diff check e build aprovados.

# Acréscimo Cartão no Novo Produto
- [x] Definir 18% como valor inicial apenas no formulário de criação.
- [x] Preservar a lógica existente de edição, Enter e salvamento da taxa global.
- [x] Validar regressão, TypeScript, 10 testes, diff check e build; pronto para checkpoint.

# Ocultar Transportadoras Permitidas na logística
- [x] Remover somente o card visual da aba de logística.
- [x] Preservar consulta, estado, seleção e envio de `allowedCarrierIds` no payload.
- [x] Atualizar regressão; TypeScript, 10 testes focados, diff check e build aprovados.

# Seleção de Prazos de Produção por produto
- [x] Reutilizar o componente compartilhado em Novo Produto e Editar Produto.
- [x] Adicionar checkbox por prazo e persistir o estado ativo/inativo no vínculo do produto.
- [x] Inicializar a edição com os vínculos já salvos via `productDeliveryOptions.isActive`.
- [x] Criar regressão; TypeScript, 40 testes focados, diff check e build aprovados.

# Exclusão definitiva de Pedidos Excluídos
- [x] Remover a exigência do PIN Mobile da interface e do contrato tRPC.
- [x] Restringir a operação e a consulta da lixeira à sessão de Admin/Superadmin de backoffice.
- [x] Preservar o registro do administrador responsável na auditoria (`deletedByAdminName` e `permanentlyDeletedByAdminName`).
- [x] Adicionar botão explícito `Confirmar exclusão definitiva`.
- [x] Criar regressão; TypeScript, 12 testes focados, diff check e build aprovados.

# Senhas e validação nos modais de acesso
- [x] Criar campo compartilhado com olho para exibir/ocultar senha; a máscara nativa mantém os caracteres anteriores ocultos enquanto novos dígitos são digitados.
- [x] Aplicar nos modais Novo Operador, Novo Administrador e redefinição de senha usada por Editar Operador/Administrador.
- [x] Validar campos obrigatórios antes das mutations e informar os nomes ausentes; senha exige mínimo de 8 caracteres.
- [x] Criar regressões; TypeScript, 14 testes focados, diff check e build aprovados.

# Confirmação de mudanças manuais de status
- [x] Alterar o estado selecionado dos filtros dos dois Kanbans para cinza escuro, mantendo rosa nos demais elementos de navegação.
- [x] Exigir confirmação antes de mudanças manuais no Kanban, inclusive drag-and-drop.
- [x] Exigir confirmação no seletor manual do detalhe acessado por Novos Pedidos e Todos os Pedidos.
- [x] Preservar o modal específico da entrega/protocolo e as automações existentes.
- [x] Validar regressões; TypeScript, 18 testes focados, diff check e build aprovados.

# Ocultar Transportadoras Permitidas também no Novo Produto
- [x] Remover somente o bloco visual da tela de criação.
- [x] Preservar `allowedCarrierIds`, autosave, duplicação e payload de criação.
- [x] Criar regressão; TypeScript, 12 testes focados, diff check e build aprovados.

# Dimensões logísticas em metros
- [x] Exibir Largura, Altura e Comprimento em metros no Novo Produto e Editar Produto.
- [x] Converter metros para centímetros somente no payload interno, preservando frete, banco e cálculos.
- [x] Remover apenas o botão visual “Salvar Informações Logísticas”.
- [x] Preservar a persistência da edição com autosave após a remoção do botão e manter zero sem medida em branco.
- [x] Criar regressão; TypeScript, 17 testes focados, diff check e build aprovados.
# Altura dos cards do Dashboard de Produção
- [x] Igualar o padding dos cards de Pré-Impressão ao padding dos cards de Status de Produção.
- [x] Preservar larguras, dados, filtros e comportamento dos cards.
- [x] Remover truncamento de texto e usar altura compartilhada de 120px nas duas fileiras.
- [x] Validar visualmente, TypeScript, 13 testes focados, diff check e build.
# Padronização da página Pré-impressão
- [x] Aplicar aos cards isolados o mesmo padrão final do dashboard geral: altura de 120px e padding p-3.
- [x] Remover apenas compactações/truncamentos visuais sem alterar filtros, indicadores ou status.
- [x] Validar regressão da página, TypeScript, 13 testes focados, diff check, build e inspeção visual.

# Barra lateral em Logística > Configurações com admin_session
- [x] Verificar sessão, rota, permissões e preenchimento automático da busca do menu.
- [x] Impedir que credenciais preenchidas automaticamente filtrem o menu e isolar o formulário de token logístico.
- [x] Manter as permissões e as configurações/frete sem alterações; adicionar limpeza e feedback de busca vazia.
- [x] Validar 21 testes focados, TypeScript, build e capturas das duas páginas logísticas.
- [x] Salvar checkpoint publicável.

Diagnóstico: a referência mostra a estrutura da sidebar presente, porém sua busca preenchida com um e-mail. `NavLink` oculta todos os itens ao buscar esse e-mail. A página já usava `AdminLayout` no loading e no conteúdo; o campo de token usava `type=password` sem isolamento de autocomplete. A busca agora descarta e-mails, fica somente-leitura até receber foco, tem formulário próprio e instruções para gerenciadores de senha. Os campos de token/e-mail do Melhor Envio ficam em formulário separado com nomes específicos. As regras de autenticação/permissão e as mutations logísticas não foram alteradas.

Validação: 21 testes passaram, TypeScript e build aprovados; capturas do preview mostram sidebar e Configurações/Dashboard logísticos corretamente. O navegador da produção não tinha sessão autenticada (redirecionou ao login); nenhuma configuração foi salva e nenhum teste de conexão foi disparado. A confirmação no domínio oficial depende de publicar o checkpoint e abrir com a sessão do usuário.

# Edição de produto — autosave logístico e texto completo das especificações
- [x] Impedir salvamento/toast ao hidratar o produto; salvar apenas diferenças originadas por edição do usuário.
- [x] Preservar autosave, conversão metros/centímetros, transportadoras e erros de salvamento.
- [x] Expandir as especificações ao abrir/receber texto salvo, ao digitar e ao variar largura, mantendo `spec.label` e quebras de linha.
- [x] Validar 22 regressões focadas, TypeScript, diff check e build de produção; pronto para checkpoint.
# Galeria do produto — expansão Desktop
- [x] Ampliar a coluna esquerda no breakpoint `xl` e manter a imagem principal em largura total.
- [x] Remover setas e scroll horizontal das miniaturas somente no Desktop, distribuindo até seis miniaturas lado a lado.
- [x] Liberar a descrição no Desktop com altura natural, mantendo o `line-clamp-5` no Mobile/tablet.
- [x] Validar TypeScript, 9 regressões pertinentes, diff check, build e screenshots Desktop/Mobile.

# Regressão de produção por item em pedidos com múltiplos itens
- [x] Corrigir a query `workflow: production` para incluir pedidos ainda `analisando` quando algum item já foi enviado à produção.
- [x] Garantir que o Status de Produção liste os itens individuais e que a fila global só avance quando todos os itens estiverem em produção.
- [x] Preservar o avanço global existente: `em_producao` somente quando todos os itens estão em `em_producao`, `impresso` ou `acabamento_finalizado`.
- [x] Criar regressão de pedido com múltiplos itens; TypeScript, 20 testes focados, diff check e build aprovados.

Diagnóstico inicial: `server/db.ts:getAllOrders({ workflow: "production" })` filtra apenas `orders.status = "em_producao"`. Porém `triggerProductionStart` corretamente mantém o pedido como `analisando` enquanto ainda existe item fora da produção. Assim, o item enviado é salvo, mas o pedido inteiro é excluído da query do Status de Produção.

# Trava global e etiquetas por item
- [x] Impedir no backend qualquer mudança manual para `em_producao` enquanto houver item fora da produção; manter `analisando` sem resetar itens já enviados.
- [x] Remover o bloco inferior “Produtos finalizados e etiquetas”.
- [x] Colocar checkbox, indicador de impressão e botão de etiqueta dentro do card correspondente, usando o `orderItemId` do item.
- [x] Validar TypeScript, 18 testes focados, diff check e build de produção.

# Tag de status na página Pré-impressão
- [x] Derivar a segunda tag somente dos status de pré-impressão, ignorando `acabamento_finalizado` e demais estados de produção.
- [x] Exibir `Analisando` quando o pedido estiver nessa fase e não houver status de pré-impressão mais específico.
- [x] Criar regressão; TypeScript, 2 testes focados, diff check e build de produção aprovados.

# Trava visual e status de itens em Pré-impressão e Detalhe do Pedido
- [x] Mapear os estados por item e a persistência da prévia aprovada.
- [x] Exibir `Em Produção` para itens já enviados, preservar a prévia aprovada e renomear o botão para `Enviar para Produção`.
- [x] Bloquear controles após envio, adicionar accordion fechado por padrão na visão operacional e aviso de `Refazendo Material`.
- [x] Aplicar o mesmo contrato visual nas telas de Pré-impressão e Detalhe/Acompanhamento sem alterar automações existentes.
- [x] Criar regressões; TypeScript, 12 testes focados, diff check e build de produção aprovados.

# Unificação do cartão de item no detalhe administrativo
- [x] Criar `OrderItemWorkflowCard` como shell compartilhado para Pré-impressão, visão operacional e detalhe aberto por Todos os Pedidos.
- [x] Inicializar itens já enviados recolhidos no detalhe geral e manter expansão manual por seta.
- [x] Propagar `disabled` ao bloco de Pré-impressão, prévia, upload, checkboxes, comunicação e ação de envio.
- [x] Preservar refetch periódico de 15s e invalidações após mutations para sincronização entre operador e Admin.
- [x] Atualizar regressões; TypeScript, 12 testes focados, diff check e build de produção aprovados.
