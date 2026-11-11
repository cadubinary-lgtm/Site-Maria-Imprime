# Correção de permissões Comercial / Vendas
- [x] Revisar a definição da árvore de menus e o motivo de Comercial/Vendas não ter seta.
- [x] Corrigir a renderização do grupo no modal de criação/edição com o mesmo comportamento expansível dos demais.
- [x] Corrigir o filtro do menu para que Comercial/Vendas não apareça quando não estiver selecionado.
- [x] Preservar o comportamento de Acesso Total e permissões individuais já existentes.
- [x] Criar regressões, validar TypeScript, testes e build; salvar checkpoint.

## Botão Pedidos em Reprodução — em andamento
- [x] Consolidar estilos duplicados mantendo o estado ativo/inativo.
- [x] Confirmar que o filtro, limpar e aria-pressed continuam funcionando.
- [x] Validar TypeScript, regressão visual, build e salvar checkpoint.

## Filtro de Pedidos em Reprodução — em andamento
- [x] Reconhecer `correctionAction` rework/reworked e `refazendo_material` na listagem.
- [x] Não confundir reenvio de arte ou problema genérico com refação de material.
- [x] Validar filtro, TypeScript, build e salvar checkpoint.
# Busca do cabeçalho público — concluída
Removido somente o campo de pesquisa do topo em telas desktop. A busca do banner, a busca mobile, categorias, materiais, navegação da logo e toda a lógica de pesquisa permanecem preservadas. TypeScript, testes de cabeçalho/logo, build e diff check aprovados.

## Medidas do configurador — concluída
Nos campos públicos Largura e Altura, removidos os spinners nativos com CSS e bloqueada a alteração acidental pelo scroll com perda de foco no wheel. O cálculo, o valor digitado, o avanço por Enter, o mobile e o restante do layout permanecem inalterados. TypeScript, teste específico, build e diff check aprovados.

## Botões de Enviar Arquivo — concluída
Upload de arquivos e Link da arte agora usam título em linha única e texto de apoio na linha seguinte, com altura vertical reduzida e alinhamento consistente. Cores, ícones, estados, seleção de upload/link e funcionamento foram preservados. TypeScript, teste estrutural, build e diff check aprovados.

## Revisão dos botões de Enviar Arquivo — concluída
Consolidados os estilos duplicados gerados na edição automática, mantendo os valores visuais finais válidos no botão Upload e preservando o botão Link. O JSX ficou válido sem alterar a lógica de seleção, upload ou link. TypeScript, teste focado, build e diff check aprovados.

## Responsividade mobile de Enviar Arquivo — concluída
No mobile, Upload de arquivos e Link da arte ficam empilhados e ocupam a largura disponível. A caixa de seleção organiza título e formatos no bloco superior e o botão Selecionar em uma linha própria, sem alterar o layout desktop, upload, drag-and-drop ou cálculo. TypeScript, testes focados, build e diff check aprovados.

## Revisão tipográfica dos controles de upload — concluída
Consolidados os estilos duplicados aplicados automaticamente nas opções Arquivo único e no bloco de seleção de arquivos, preservando os valores finais de tipografia sem alterar responsividade, fluxo, upload ou drag-and-drop. TypeScript, testes focados, build e diff check aprovados.

## Abas informativas da página de produto — concluído
MariaGuide desktop movido para depois do grid completo, abaixo de configuração, termos e resumo, ocupando a largura total disponível; conteúdo, ícones, abas e funcionamento preservados, com mobile intacto. TypeScript, 11 testes focados, build de produção e diff check aprovados.

## Abas informativas da página de produto — concluído
- MariaGuide desktop movido para depois do grid completo, abaixo de configuração, termos e resumo, ocupando a largura total disponível.
- MariaGuide mobile preservado no fluxo original com `lg:hidden`.
- Conteúdo, ícones, abas e funcionamento não foram alterados.
- TypeScript, teste focado, build de produção e diff check aprovados.

## MariaGuide conforme referência desktop — concluído
- Container compacto ocupa `w-full`.
- Quatro abas superiores ficam em uma única fileira no desktop (`lg:grid-cols-4`).
- Painel aberto ocupa a largura total abaixo das abas (`lg:grid-cols-1`).
- Mobile permanece em duas colunas e sem alteração de conteúdo ou lógica.
- TypeScript, 11 testes focados, build de produção e diff check aprovados.

## Correção real da largura desktop do MariaGuide — em andamento
O ajuste anterior alterou apenas o componente interno, mas o bloco continuou preso ao grid central. Corrigir o contêiner pai para o guia ocupar a largura completa do conteúdo desktop, preservando mobile e lógica.

## MariaGuide com largura desktop corrigida — concluído
O wrapper desktop agora usa largura de viewport (`lg:w-[calc(100vw-2rem)]`) com centralização por breakout (`lg:left-1/2` e `lg:-translate-x-1/2`), garantindo que o bloco não permaneça preso à coluna estreita. O mobile continua usando o bloco original em `lg:hidden`. Teste estrutural do configurador (8 testes), TypeScript e `git diff --check` aprovados.

## Alinhamento central do MariaGuide conforme referência — concluído
Removido o breakout de viewport que esticava o bloco até as bordas. O MariaGuide desktop agora fica centralizado em `max-w-6xl`, com padding lateral, alinhado aos blocos principais do configurador. O mobile permanece intacto. Teste de layout (8 testes), TypeScript e diff check aprovados.

## Edições visuais do usuário reproduzidas — concluído
Aplicadas as dimensões desktop solicitadas: wrapper de 1262×840 px; MariaGuide compacto de 1244×654 px com os espaçamentos definidos; títulos dos cards em 15 px com recuo de 8 px; ícones superiores em 20 px. Os estilos foram escritos de forma válida, sem duplicação de atributos. Teste focado (8 casos), TypeScript, build e diff check aprovados.

## Ajuste final de padding e largura — concluído
Consolidados os valores finais das edições do usuário: wrapper com largura 1262 px, altura 840 px, padding-left 10 px e padding-right 19 px; MariaGuide com largura 1250 px, mantendo altura 654 px e margens anteriores. Duplicações de atributos foram removidas sem mudar a intenção visual. Teste focado (8 casos), TypeScript, build e diff check aprovados.

## Espaçamento final do resumo do pedido — concluído
Consolidado o ajuste visual solicitado: resumo com padding-top 0 px, padding-bottom 20 px e padding-left 1 px; bloco de botões com padding-top 20 px. Atributos duplicados removidos sem alterar a estrutura ou a lógica. Teste focado (8 casos), TypeScript, build e diff check aprovados.

## Etiqueta de expedição conforme pedido — em andamento
Reformular a etiqueta para seguir a referência visual enviada, mantendo dados dinâmicos do pedido: pagamento pelo paymentStatus, entrega/retirada pelo shippingMethod/shippingLabel, prazo, cliente, item, quantidade, especificações e arte aprovada. Preservar QR Code, material refeito, impressão individual/em lote e o fluxo atual de expedição.

## Etiqueta de expedição conforme pedido — concluído
A etiqueta agora segue a referência visual: cabeçalho Maria Imprime/Expedição, pedido, QR Code, arte aprovada em destaque, cliente, material, quantidade, itens X/Y, prazo, pagamento, entrega e produto. Pagamento usa `paymentStatus` real (Pago, Parcialmente pago, Pendente ou Pagamento não aprovado); entrega usa a opção real do pedido. Todas as especificações adicionais, endereço, telefone, previsão e observações seguem em página de continuação quando necessário. Material refeito permanece destacado. Numeração X/Y considera todos os itens do pedido. Testes focados (19), TypeScript, build e diff check aprovados.

## Ajuste final do MariaGuide e footer — concluído
Preservadas as edições do usuário: MariaGuide compacto com 1251 × 670 px e margens anteriores; footer com padding-top 3 px e margin-top 15 px; bloco textual com margin-bottom -18 px; título e ação com margin-top 11 px; descrição com padding-top 3 px e margin-bottom -12 px. Os estilos duplicados foram consolidados nos elementos corretos. Teste de layout (8), TypeScript, build e diff check aprovados.

## Correção visual da etiqueta conforme referência — concluído
A primeira página da etiqueta foi reorganizada para o modelo da imagem: arte aprovada e QR Code no topo; abaixo, duas colunas com Cliente, Material, Quantidade e Itens à esquerda; Prazo de Produção, Pagamento e Entrega à direita. A continuação agora aparece somente para especificações extras, endereço, telefone, previsão e observações, mantendo todos os dados reais do pedido. Testes focados (19), TypeScript, build e diff check aprovados.

## Etiqueta conforme referência final — concluído
A etiqueta foi ajustada para uma única página no formato da imagem enviada: cabeçalho preto com Maria Imprime/Expedição e pedido; arte aprovada grande à esquerda; QR Code à direita; campos em duas colunas abaixo — Cliente, Material, Quantidade e Itens; Prazo de Produção, Pagamento e Entrega. Valores de pagamento e entrega são traduzidos a partir dos dados reais do pedido, evitando códigos internos. Testes focados (19), TypeScript, build e diff check aprovados.

## Prazo em dias na etiqueta e Meus Pedidos — em andamento
Alterar apenas a apresentação visual fora do configurador: converter prazoName/prazoHours para Mesmo dia, 24 horas ou X dias úteis na etiqueta e no acompanhamento do cliente, preservando cálculo, cadastro e configurador.

## Prazo em dias na etiqueta e Meus Pedidos — concluído
Criado formatador visual separado: 120h aparece como “5 dias úteis”, 24h como “24 horas” e nomes de mesmo dia como “Mesmo dia”. Aplicado na etiqueta de expedição e no OrderDetailPage do cliente via OrderItemSpecs, sem alterar configurador, cadastro do produto, cálculo, prazoName ou prazoHours persistidos. Admin, carrinho e demais telas mantêm a apresentação anterior. Testes específicos (10), TypeScript e diff check aprovados.

## Fluxo do checkout — Dados → Entrega → Endereço — em andamento
Corrigir somente a navegação do botão Continuar para que o cliente revise a entrega antes do endereço, preservando cálculos, validações, pagamento e revisão.

## Fluxo do checkout — Dados → Entrega → Endereço — concluído
A seleção automática de frete deixou de navegar sozinha para Endereço ou Pagamento. Agora o cliente permanece na etapa Entrega para revisar a opção escolhida e só avança ao clicar em Continuar; retirada continua pulando Endereço apenas após a confirmação nessa etapa. Validações, cálculo de frete, pagamento, revisão e demais fluxos foram preservados. 9 testes focados, TypeScript, build e diff check aprovados.

## Revisão do checkout — remover duplicidade de Retirada na Loja — em andamento
Remover somente o bloco verde redundante da revisão; manter Entrega Selecionada, resumo lateral, alteração de envio e lógica de retirada.

## Revisão do checkout — remover duplicidade de Retirada na Loja — concluído
Removido apenas o bloco verde redundante “Retirada na Loja / Sem necessidade de endereço de entrega” da etapa Revisão do Pedido. Mantido o bloco “Entrega Selecionada” abaixo, o resumo lateral, “Alterar forma de envio” e toda a lógica de retirada. 10 testes focados, TypeScript, build e diff check aprovados.

## Prazo amigável no Meu Carrinho — em andamento
Aplicar o formatador visual já existente no CartPage e no carrinho lateral, mantendo configurador, cadastro, persistência e cálculo intactos.

## Prazo amigável no Meu Carrinho — concluído
Aplicado o mesmo formatador visual já usado na etiqueta e no acompanhamento: 120h aparece como “5 dias úteis”, 24h como “24 horas” e Mesmo Dia como “Mesmo dia”. Ativado no CartPage e no carrinho lateral, sem alterar configurador, cadastro do produto, dados persistidos ou lógica de cálculo. 12 testes focados, TypeScript, build e diff check aprovados.

## Meu Carrinho — remover card rosa de ambiente protegido — em andamento
Remover somente o card visual rosa da lateral, preservando resumo, finalização, itens, frete e demais comportamentos.

## Meu Carrinho — remover card rosa de ambiente protegido — concluído
Removido somente o card rosa “Ambiente protegido — navegação segura e proteção dos seus dados” da lateral do Meu Carrinho. Resumo do pedido, Finalizar Pedido, itens, frete, prazos e lógica permanecem intactos. 7 testes focados, TypeScript, build e diff check aprovados.

## Etiqueta — preservar composição inteira da arte aprovada — em andamento
Corrigir somente o enquadramento da imagem na etiqueta para não cortar/ampliar a prévia aprovada; preservar QR Code, dados e layout.

## Etiqueta — preservar composição inteira da arte aprovada — concluído
Substituído o recorte quadrado centralizado por enquadramento contain horizontal, preservando toda a composição da prévia aprovada dentro da área da etiqueta. QR Code, dados, prazo, pagamento, entrega e layout permanecem intactos. 19 testes focados, TypeScript, build e diff check aprovados.

## Já Impressos — layout igual a Acabamento Finalizado — em andamento
Reaproveitar a estrutura visual do card de acabamento finalizado na fila Já Impressos e trocar somente a ação textual para Reimprimir, preservando seleção, filtros, status e mutations.

## Já Impressos — layout igual a Acabamento Finalizado — concluído
A fila Já Impressos agora usa cards completos com prévia aprovada, nome do produto, status, seleção individual, contador de impressões e ação Reimprimir. A filtragem, seleção em lote, mutation e regras de permanência da fila foram preservadas. 31 testes focados, TypeScript, build e diff check aprovados.

## Aviso de qualidade do arquivo no configurador — em andamento
Remover apenas a apresentação de DPI/baixa resolução no configurador e exibir o aviso jurídico solicitado; preservar upload, validações e demais telas.

## Aviso de qualidade do arquivo no configurador — concluído
Removida somente a apresentação visual de “Baixa resolução · DPI” e da mensagem de pixelização no card de upload do configurador. Inserido o texto jurídico solicitado sobre a responsabilidade pela resolução original do arquivo. Upload, análise interna, validações, confirmação, demais telas e regras existentes foram preservados. 29 testes focados, TypeScript, build e diff check aprovados.

## Mensagem azul de arquivo profissional — PDF — em andamento
Ocultar apenas o aviso azul para arquivos PDF no configurador; manter o aviso amarelo, upload, validações e demais formatos inalterados.

## Mensagem azul de arquivo profissional — PDF — concluído
O aviso azul de “arquivo profissional” agora é ocultado somente quando a extensão é PDF. Para CDR, PSD e demais formatos contemplados, a apresentação permanece igual. O aviso amarelo jurídico, upload, análise interna e validações não foram alterados. 58 testes focados, TypeScript, build e diff check aprovados.

## Carrinho — Recomprar produto e catálogo — em andamento
Adicionar Recomprar produto antes de Continuar comprando, reabrindo o produto sem configurações; ajustar Continuar comprando para /catalogo e preservar carrinho e demais fluxos.

## Carrinho — Recomprar produto e catálogo — concluído
Continuar comprando agora fecha o painel e redireciona para /catalogo. Foi adicionado Recomprar produto antes desse botão; ele fecha o painel e abre o primeiro produto do carrinho pela rota de configuração, iniciando uma nova configuração sem reaproveitar seleções anteriores. Carrinho, quantidades, itens e checkout foram preservados. 5 testes de carrinho, TypeScript, build e diff check aprovados.

## Carrinho — remover mensagem de segurança — em andamento
Remover somente a linha “Compra 100% segura. Seus dados estão protegidos.” do rodapé do carrinho lateral, preservando ações, totais e checkout.

## Carrinho — remover mensagem de segurança — concluído
Removida somente a linha “Compra 100% segura. Seus dados estão protegidos.” e seu ícone do rodapé do carrinho lateral. Botões, recompra, catálogo, totais, checkout e demais fluxos preservados. 5 testes de carrinho, TypeScript, build e diff check aprovados.

## Mascote loiro no checklist de pré-impressão — em andamento
Trocar somente o asset do mascote com lupa na seção Antes de imprimir, mantendo tamanho, posição, textos e layout existentes.

## Mascote loiro no checklist de pré-impressão — concluído
Substituído somente o asset desktop do mascote com lupa pelo arquivo loiro enviado. Tamanho, posição absoluta, seção, textos, checklist, botão e mascote mobile foram preservados. 10 testes pertinentes, TypeScript, build e diff check aprovados. Um teste legado não relacionado permanece com expectativa antiga de rota/classe e não foi alterado.

## Mascote loiro no checklist mobile — em andamento
Trocar somente MOBILE_MASCOTE pelo asset loiro enviado; preservar desktop, proporções, posição, textos, checks e botão.

## Mascote loiro no checklist mobile — concluído
Substituído somente o `MOBILE_MASCOTE` pelo asset loiro com lupa enviado. O mascote desktop, dimensões, posição, textos, checks, botão e estrutura responsiva foram preservados. 10 testes pertinentes, TypeScript, build e diff check aprovados.

## Mascote loiro maior no checklist mobile — em andamento
Aumentar discretamente a coluna visual do mascote, preservando a composição, textos, checks e botão.

## Mascotes numerados mais próximos no mobile — em andamento
Reduzir somente o espaçamento horizontal entre as duas colunas da seção numerada; preservar desktop e todo o conteúdo.

## Mascotes numerados mais próximos no mobile — concluído
Na seção Como funciona, o grid mobile agora mantém o espaçamento vertical de 0.75rem e usa `gap-x-0`, aproximando horizontalmente os pares 1/2, 3/4 e 5/6. Desktop, imagens, textos, ordem e CTA foram preservados. Teste específico, TypeScript, build e diff check aprovados; expectativas legadas não relacionadas continuam inalteradas.

## Mascotes numerados mais para cima no mobile — concluído
Consolidada a edição visual solicitada: os cards da grade mobile passaram de `pt-8` para `pt-0`, removendo o espaço superior e aproximando visualmente as linhas 3/4 e 5/6. Os estilos inline duplicados foram removidos. Desktop, imagens, textos, ordem e CTA preservados. Teste específico, TypeScript, build e diff check aprovados.

## Mascote maior no FAQ — em revisão
Verificar a alteração para 294x241 px, preservar responsividade e remover duplicações de estilo sem alterar o conteúdo.

## Mascote maior no FAQ — concluído
A imagem do mascote foi ajustada para 294×241 px somente a partir de `lg`, mantendo no mobile as larguras responsivas existentes (`w-48`/`sm:w-56`). O conteúdo, grid, WhatsApp e demais elementos foram preservados. Testes do FAQ, TypeScript, build e diff check aprovados. A falha da suíte ampla permanece somente em expectativa legada de ProductDetail, fora deste ajuste.

## Ajustes mobile do mascote no FAQ — concluído
Aplicados somente no mobile: largura responsiva de até 296 px, padding superior de 3 px, margem superior de -28 px e margem inferior de -54 px. No desktop, foram preservados os valores anteriores de 294×241 px e espaçamentos neutros. Estilos inline duplicados removidos. Teste do FAQ, TypeScript, build e diff check aprovados.

## Filtro de status dos produtos — em andamento
Adicionar filtro na listagem administrativa para alternar entre produtos ativos, inativos e todos, mantendo o switch individual, os filtros de segmento, a consulta administrativa completa e o catálogo público restrito a ativos.

## Filtro de status dos produtos — concluído
A listagem administrativa agora oferece “Todos os produtos”, “Somente ativos” e “Somente inativos” em um controle acessível, combinando o status com a busca por nome e o filtro de segmento. O switch individual, a consulta administrativa completa, a preservação dos dados e o catálogo público restrito a ativos foram mantidos. Testes focados (6), TypeScript, build de produção e git diff --check aprovados.

## Reordenação de produtos com pontinhos cinza — em andamento
Reaproveitar o padrão de arrastar pelo ícone `GripVertical` usado em Gerenciar Variações, adicionar ordem persistida aos produtos e permitir reordenar a listagem com atualização otimista, feedback de sucesso/erro e sem alterar filtros, ativação ou dados dos produtos.

## Reordenação de produtos com pontinhos cinza — concluída
- Adicionado handle `GripVertical` cinza em cada produto da listagem.
- Arraste e solte disponível na listagem completa, com filtros preservados e bloqueio de reordenação quando há busca, segmento ou status selecionado.
- Ordem persistida em `products.displayOrder`, inicializada pela ordem atual sem perda de dados.
- Catálogo público, listagens por segmento e painel administrativo respeitam a mesma ordem.
- Novos produtos entram no final; falhas exibem toast e revertem o estado otimista.
- Testes focados, TypeScript, build e `git diff --check` aprovados.

## Reordenação por segmento e destaque de arraste — concluída
A listagem administrativa agora permite reordenar produtos também quando um segmento específico está selecionado. Cada segmento usa a coluna `productSegments.position`, independente da ordem global em `products.displayOrder`; o catálogo público e as consultas por segmento respeitam essa posição. O arraste permanece otimista, com confirmação ou reversão por toast, e o card em movimento recebe escala, borda rosa, sombra e anel de destaque. A migração não destrutiva foi aplicada ao banco; testes focados, TypeScript, build e `git diff --check` passaram.

## Correção responsiva do configurador — em andamento
Remover a largura fixa e os espaçamentos de desktop que estão vazando para o MariaGuide mobile. Preservar o desktop com regras `lg:` e manter o conteúdo, lógica e fluxo do configurador intactos.

## Correção responsiva do configurador — em andamento
Os valores fixos e espaçamentos introduzidos para o desktop estão sendo aplicados somente com prefixo `lg:`. O mobile permanece fluido, sem alteração de lógica, conteúdo ou fluxo do configurador.

## Correção responsiva do configurador — concluída
Os valores fixos que quebravam o Mobile foram isolados com regras `lg:`: largura, altura, margem e espaçamentos do MariaGuide/rodapé só são aplicados em telas grandes. O mobile voltou a usar largura fluida, sem alteração do desktop aprovado, conteúdo, lógica ou fluxo. Teste estrutural do configurador (10 casos), TypeScript, build, diff check e atualização da prévia passaram.

## Acordeão inteligente do configurador — concluído
Implementada uma única etapa expandida por vez no Desktop e Mobile. Avanços por variação, atributo, medidas, arquivo/link e prazo fecham a etapa anterior, mostram o resumo compacto e abrem a próxima. A abertura manual segue a mesma regra e pode fechar a etapa ativa. Adicionado `scrollIntoView({ behavior: "smooth", block: "nearest" })` para levar a etapa ativa à visualização. Cálculo, upload, validações, frete e termos foram preservados. 11 testes do configurador, TypeScript, build e diff check aprovados.

## Upload, lightbox e rolagem do configurador — em andamento
Remover somente o quadro amarelo do aviso de qualidade em Desktop e Mobile, preservar o texto em preto dentro do card verde, adicionar visualização ampliada da arte com proporção original ao clicar na miniatura e calibrar o avanço para Prazo de produção sem esconder o cabeçalho no Mobile. Não alterar cálculo, upload, validações ou demais etapas.

## Upload, lightbox e rolagem do configurador — concluído
O aviso jurídico permanece no card verde, agora sem fundo ou borda amarela e com texto preto ocupando a largura disponível. Miniaturas de imagem abrem lightbox em tela cheia com proporção original, fechamento por botão, clique externo e Escape. A rolagem passou a mirar diretamente os IDs de Arquivo, Prazo e Entrega, usando `scroll-mt-20` e `block: start` para manter o cabeçalho confortável no Mobile. 12 testes do configurador, TypeScript, build e diff check aprovados. A captura visual pública não encontrou o produto `/produto/1`, portanto a confirmação visual do conteúdo carregado ficou limitada ao teste estrutural e ao build.

## Scroll desktop preservado e aviso de qualidade expandido — em andamento
Desktop voltará ao comportamento antigo de rolagem (`nearest`), enquanto apenas o Mobile usará foco confortável no cabeçalho da etapa. O aviso jurídico será reorganizado para ocupar toda a largura interna do card verde em Desktop e Mobile, sem alterar o conteúdo, upload, lightbox ou demais fluxos.

## Scroll desktop preservado e aviso de qualidade expandido — concluído
Desktop voltou ao comportamento anterior de rolagem por índice com `block: "nearest"`; somente Mobile usa o cabeçalho específico da próxima etapa com `block: "start"` e margem confortável. O aviso jurídico foi movido para uma linha própria em grid, com `col-span-3`, `w-full`, sem margem ou limitação lateral, ocupando toda a largura interna do card verde em Desktop e Mobile. Upload, lightbox, cálculo, validações e demais fluxos foram preservados. 12 testes, TypeScript, build e diff check aprovados.

## Scroll suave do upload no Desktop — em andamento
Após o upload, somente em telas grandes, rolar suavemente até o bloco de confirmação para deixar o botão “Confirmar e continuar” visível. Depois da confirmação, preservar a rolagem existente para a próxima etapa. Mobile e demais fluxos permanecem inalterados.

## Scroll suave condicional do Desktop — concluído
Após qualquer etapa expandir, o Desktop agora verifica a posição real do conteúdo e só rola quando há corte acima ou abaixo da viewport, usando `window.scrollBy` suave e áreas de segurança. Após upload, a âncora `art-files-confirmation` centraliza o botão “Confirmar e continuar” somente no Desktop enquanto a confirmação estiver pendente. Ao confirmar, a rolagem existente para a próxima etapa permanece intacta. Mobile, cálculo, upload, lightbox e demais fluxos foram preservados. 12 testes, TypeScript, build e diff check aprovados.

## Rolagem Desktop mais suave — em andamento
Substituir o movimento imediato da rolagem automática Desktop por uma animação gradual com easing e duração confortável. Preservar o comportamento Mobile, os alvos, o upload, a confirmação e todos os fluxos já existentes.

## Rolagem Desktop mais suave — concluído
A rolagem automática do Desktop agora usa animação manual com duração de 900 ms e easing `easeInOut`, evitando o salto rápido. O mesmo tratamento foi aplicado ao posicionamento do botão de confirmação após upload. A rolagem Mobile nativa e todos os fluxos anteriores foram preservados. 12 testes, TypeScript, build e diff check aprovados.

## Retorno suave ao topo no Desktop — em andamento
Alterar somente a rolagem automática Desktop para retornar sempre ao topo da página com a animação gradual de 900 ms e easing existente. Preservar Mobile, upload, confirmação, lightbox, cálculo e demais fluxos, sem regressão estrutural.

## Retorno suave ao topo no Desktop — concluído
O Desktop agora retorna sempre ao topo da página após expansão/avanço de etapa e após o upload pendente, usando a animação gradual de 900 ms com easing suave. O Mobile mantém sua rolagem própria para o cabeçalho da próxima etapa. Upload, confirmação, lightbox, cálculo e demais fluxos foram preservados. 12 testes, TypeScript, build e diff check aprovados.

## Restauração da rolagem contextual Desktop — em andamento
Restaurar a lógica anterior: ao expandir uma etapa, o Desktop rola apenas o necessário até o conteúdo ficar visível; após upload, centraliza suavemente o bloco de confirmação. Manter duração de 900 ms, Mobile, upload, lightbox, cálculo e demais fluxos intactos.

## Restauração da rolagem contextual Desktop — concluído
A rolagem que já existia foi restaurada: o Desktop acompanha a etapa expandida somente quando ela sai da área visível, sem forçar a página para o topo. Após upload, a confirmação volta a ser centralizada suavemente. A duração permanece em 900 ms com easing gradual; Mobile e demais fluxos foram preservados. 12 testes, TypeScript, build e diff check aprovados.

## Retorno condicional após confirmação do upload — em andamento
Após confirmar o upload, retornar ao topo somente quando todos os configuradores pendentes estiverem visíveis. Se prazo, entrega ou termos ainda estiverem fora da viewport, manter a rolagem contextual existente. Preservar a animação de 900 ms, Mobile e todos os demais fluxos.

## Retorno condicional após confirmação do upload — concluído
Após confirmar o upload no Desktop, a rolagem contextual anterior é preservada quando ainda existem campos obrigatórios fora da viewport. Se todos os campos pendentes estiverem visíveis, a página retorna suavemente ao topo em 900 ms para mostrar o configurador completo. Mobile e demais fluxos permanecem inalterados. 12 testes, TypeScript, build e diff check aprovados.

## Correção da subida após upload — em andamento
Ajustar a detecção para reconhecer corretamente prazo, entrega e termos visíveis na tela. Quando todos estiverem dentro da viewport após a confirmação, retornar ao topo com 900 ms; preservar a rolagem contextual quando algum bloco ainda estiver fora.

## Correção da subida após upload — concluído
A lógica agora reconhece corretamente o bloco de termos, que antes não tinha identificador e fazia a tela acreditar que sempre havia um campo fora da viewport. Após confirmar o upload, a tela sobe suavemente quando prazo, entrega e termos estão visíveis; caso contrário, mantém a rolagem contextual. 12 testes, TypeScript, build e diff check aprovados.

## Correção da subida após upload — concluído
A lógica agora reconhece corretamente o bloco de termos, que antes não tinha identificador e fazia a tela acreditar que sempre havia um campo fora da viewport. Após confirmar o upload, a tela sobe suavemente quando prazo, entrega e termos estão visíveis; caso contrário, mantém a rolagem contextual. 12 testes, TypeScript, build e diff check aprovados.

## Topo após confirmar upload — em andamento
Após o cliente confirmar o upload, o Desktop sempre retornará suavemente ao topo em 900 ms, exibindo o configurador e o resumo do pedido. A rolagem contextual anterior continuará válida para outras expansões; Mobile e demais fluxos permanecem inalterados.

## Topo após confirmar upload — concluído
No Desktop, após confirmar o upload, a etapa de prazo é aberta e a página sempre retorna suavemente ao topo em 900 ms para exibir o configurador e o resumo do pedido juntos. No Mobile, o comportamento anterior com avanço contextual permanece intacto. 12 testes, TypeScript, build e diff check aprovados.

## Topo após aceitar os termos — em andamento
Ao marcar “Aceito os termos e condições”, o Desktop retornará suavemente ao topo em 900 ms para manter o configurador e o resumo visíveis. Preservar Mobile, upload, confirmação, validações e demais fluxos.

## Topo após aceitar os termos — concluído
Ao marcar “Aceito os termos e condições”, o Desktop agora retorna suavemente ao topo em 900 ms para manter o configurador e o resumo do pedido visíveis. O Mobile não sofre rolagem adicional e preserva seu comportamento anterior. Upload, confirmação, validações e demais fluxos foram mantidos. 12 testes, TypeScript, build e diff check aprovados.

## Botão continuar e confirmar em Medidas — em andamento
Adicionar ação manual responsiva na etapa de medidas para avançar à próxima etapa, mantendo o auto avanço existente e sem alterar cálculo, validação ou demais fluxos.

## Botão continuar e confirmar em Medidas — concluído
A etapa de Medidas agora tem o botão responsivo “Continuar e confirmar” em Desktop e Mobile. Ele valida largura e altura, cancela o temporizador quando usado e avança para Enviar Arquivo. O auto avanço de 2 segundos permanece ativo, assim como Enter, cálculo de área, validações e demais fluxos. 12 testes, TypeScript, build e diff check aprovados.

## Auto avanço de Medidas em 4 segundos — em andamento
Aumentar o temporizador de avanço automático para 4 segundos em Desktop e Mobile. Na mensagem de confirmação, exibir 4 segundos no Desktop e manter no Mobile a frase solicitada com 2 segundos em uma única linha. Preservar o botão manual e demais fluxos.

## Auto avanço de Medidas em 4 segundos — concluído
O auto avanço foi alterado para 4 segundos em Desktop e Mobile. No Desktop, a mensagem informa 4 segundos; no Mobile, a frase “Medidas confirmadas — avançando em 2 segundos...” permanece em uma única linha. O botão manual, Enter, cálculo e demais fluxos foram preservados. 12 testes, TypeScript, build e diff check aprovados.

## Conteúdo inferior do MariaGuide dentro do cartão — em andamento
No Desktop, remover a altura fixa e margens negativas que fazem o título e o texto inferior escaparem do campo. Manter largura, abas, conteúdo e Mobile sem alterações.

## Conteúdo inferior do MariaGuide dentro do cartão — concluído
No Desktop, o MariaGuide deixou de usar altura fixa e margens negativas no footer. O cartão agora cresce conforme o conteúdo, mantendo título, descrição e botão dentro da área branca com borda. Largura, abas, conteúdo e Mobile foram preservados. 12 testes, TypeScript, build e diff check aprovados.

## Carrinho mobile e opções de frete — concluído
No mobile, o carrinho agora fica como painel fixo abaixo do Header, com a barra da logo visível, tela inteira, rolagem interna preservada e scrollbar visual ocultada. No Desktop, continua como coluna lateral de 30% sem alteração funcional. As opções de entrega foram reorganizadas em linhas estáveis: nome/método, prazo abaixo e valor alinhado à direita, evitando sobreposição entre “Entrega Local — Moto/Carro”, preço e prazo. 9 testes focados, TypeScript, build e diff check aprovados; prévia mobile do checkout validada.

## Isolamento do scroll do carrinho mobile — em andamento
Transformar o painel mobile em um único contexto de rolagem, impedir scroll da página subjacente enquanto o carrinho estiver aberto e preservar a coluna lateral do Desktop e as ações atuais.

## Isolamento do scroll do carrinho mobile — concluído
O carrinho mobile agora possui um único scroll interno no painel inteiro, como a janela de Finalizar Pedido. Ao abrir, o scroll do body e do container público subjacente é bloqueado; ao fechar, ambos são restaurados. Header, itens, totais, rodapé e ações permanecem dentro do mesmo painel rolável. Desktop continua como coluna lateral, sem bloqueio global. 9 testes focados, TypeScript, build e diff check aprovados.

## Carrinho mobile e cancelamento auditável — em andamento
- [x] Adicionar interceptação do botão voltar do celular e corrigir a altura/abertura superior do drawer sem alterar desktop.
- [x] Adicionar modal obrigatório de cancelamento com forma de devolução, transação e motivo.
- [x] Persistir auditoria do estorno e lançar uma saída vinculada no fluxo de caixa.
- [x] Adicionar regressões e validar TypeScript, testes e build antes do checkpoint.

## Correção do recebimento de pagamento em produção — em andamento
- [x] Atualizar o enum de `orderStatusHistory` para aceitar `finalizado` em produção.
- [x] Adicionar teste de regressão para baixa de pagamento que finaliza pedido.
- [x] Validar TypeScript, testes, build e salvar checkpoint publicável.

## Exclusão completa de pedido cancelado — concluído
- [x] Remover referências `pedido_estorno` do fluxo de caixa na exclusão definitiva.
- [x] Remover auditoria de estorno e preservar esses dados no snapshot restaurável.
- [x] Validar regressões, TypeScript, build e diff antes do checkpoint.

## Todos os Estornos — em andamento
- [x] Criar query administrativa com busca, filtros por método e período, totais e paginação simples.
- [x] Criar página e rota `/admin/financeiro/estornos` com visão auditável dos estornos.
- [x] Adicionar item na sidebar e card no Dashboard Financeiro sem alterar os fluxos existentes.
- [x] Criar regressões, validar TypeScript/build e salvar checkpoint.

## Ordem e visualização completa do carrinho — concluído
- [x] Garantir ordem estável dos itens pelo momento de inclusão no backend.
- [x] Separar a rolagem da lista do cabeçalho e rodapé em Desktop e Mobile para todos os itens serem acessíveis.
- [x] Validar que ações, resumo, checkout, recomprar e carrinho completo permanecem intactos.
- [x] Criar regressões, validar TypeScript/build e salvar checkpoint.

## Indicador de posição dos itens no carrinho — concluído
- [x] Exibir Item X/Y em cada item do drawer, usando a posição real e o total de itens.
- [x] Preservar ordem, quantidade, expansão, remoção, checkout e responsividade.
- [x] Criar regressão, validar TypeScript/build e salvar checkpoint.

## Catálogo Desktop — concluído
- [x] Adicionar Todos os Produtos no topo da barra lateral, antes dos segmentos.
- [x] Mover a busca para acima da grade de produtos somente no Desktop.
- [x] Preservar Mobile, filtros, rotas, ordenação e cards existentes.
- [x] Criar regressão, validar TypeScript/build e salvar checkpoint.

## CTA Ver todos os produtos — concluído
- [x] Fazer o CTA abrir o catálogo Desktop já com Todos os Produtos selecionado.
- [x] Ignorar o parâmetro no Mobile e preservar o fluxo mobile atual.
- [x] Criar regressão, validar TypeScript/build e salvar checkpoint.

## Filtros compactos em Gerenciamento de Pedidos — concluído
- [x] Reorganizar filtros no Desktop no padrão compacto de O.S., com busca e pills de status na mesma faixa.
- [x] Preservar no Mobile o filtro expansível e todos os filtros existentes, incluindo vendedor e reprodução.
- [x] Criar regressão, validar TypeScript/build e salvar checkpoint.

## Filtro por vendedor e período em Todos os Pedidos — concluído
- [x] Tornar o filtro por vendedor visível na faixa Desktop, preservando o controle Mobile existente.
- [x] Adicionar Todo período, Este mês, Mês passado e Personalizado, com datas inicial/final.
- [x] Aplicar o período sobre a data de criação dos pedidos, sem alterar a consulta ou o fluxo de vendedores.
- [x] Criar regressão, validar TypeScript/build e salvar checkpoint.

## Filtros de status legíveis em Gerenciamento de Pedidos — concluído
- [x] Aplicar flex-wrap, gap e padding adequados aos status no Desktop.
- [x] Preservar vendedor, período, Mobile e lógica de filtros.
- [x] Validar regressão, TypeScript/build e salvar checkpoint.

## Padronização visual real dos filtros de pedidos — concluído
- [x] Comparar e replicar classes visuais do Fluxo de Caixa na busca, vendedor, período e status.
- [x] Garantir flex-wrap e gaps reais sem alterar a lógica ou o Mobile.
- [x] Validar com teste, TypeScript/build e inspeção renderizada antes do checkpoint.

## Filtros cinza e refação separada — concluído
- [x] Aplicar a tonalidade cinza escuro do Kanban aos status Desktop.
- [x] Separar Refazendo material em linha inferior com ícone e divisória cinza.
- [x] Preservar lógica, filtros e Mobile; validar testes, build e inspeção visual.

## Painel simultâneo de refações — em andamento
- [x] Manter Refazendo material selecionado em cinza quando ativo.
- [x] Exibir painel independente de pedidos em refação acima da lista principal sem substituir a lista geral.
- [x] Preservar filtros, busca, paginação, Mobile e ações existentes; validar visualmente e salvar checkpoint.

## Swipe mobile na galeria do produto — em andamento
- [x] Permitir trocar a imagem principal arrastando o dedo horizontalmente no mobile.
- [x] Manter setas, miniaturas, lightbox, Desktop e demais fluxos sem regressão.
- [x] Criar regressão, validar TypeScript/build, inspecionar Mobile e salvar checkpoint.

## Link de login no aviso de cliente cadastrado — em andamento
- [x] Transformar o aviso de e-mail já cadastrado em link destacado para a página de login.
- [x] Preservar o e-mail e o fluxo do checkout ao navegar para autenticação, sem regressão no Mobile/Desktop.
- [x] Criar regressão, validar TypeScript/build, inspecionar Mobile e salvar checkpoint.

## Refinamento do link de login e alerta do configurador — em andamento
- [x] Remover sublinhado do link e adicionar “Clique aqui” em cinza claro antes de “Fazer login para continuar”.
- [x] Alterar “Complete os campos abaixo” para “Complete os campos acima”.
- [x] Atualizar regressões, validar TypeScript/build e salvar checkpoint.

## Atalhos Mobile de Login e Cadastro — em andamento
- [x] Substituir o ícone hambúrguer Mobile por dois ícones acessíveis para Login e Cadastro.
- [x] Preservar carrinho, Desktop, rotas existentes, autenticação e demais ações do cabeçalho.
- [x] Criar regressão, validar TypeScript/build, inspecionar Mobile e salvar checkpoint.

## Cabeçalho Mobile de Meus Pedidos — em andamento
- [x] Reorganizar o bloco superior no Mobile sem alterar o Desktop.
- [x] Preservar busca, filtros, cards, Novo Pedido e navegação existentes.
- [x] Criar regressão, validar TypeScript/build, inspecionar Mobile e salvar checkpoint.

## Reorganização Mobile do detalhe de Meus Pedidos — em andamento
- [x] Reorganizar cabeçalho do pedido, retorno e ação Recomprar no Mobile.
- [x] Corrigir a composição responsiva do acompanhamento e dos itens sem alterar lógica ou Desktop.
- [x] Preservar status, progresso, especificações, recompra, navegação e demais ações existentes.
- [x] Criar regressões, validar TypeScript/build, inspecionar Mobile e salvar checkpoint.

## Menu Mobile autenticado — em andamento
- [x] Remover a barra de busca interna do menu Mobile.
- [x] Padronizar “Meus Pedidos” com o mesmo layout compacto de “Minha Conta”.
- [x] Exibir o nome do cliente na barra superior Mobile, preservando carrinho e menu.
- [x] Criar regressão, validar TypeScript/build, inspecionar Mobile e salvar checkpoint.
