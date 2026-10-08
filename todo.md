## Ordem de Serviço — especificações e logística
- [x] Manter somente medida e variações relevantes nas especificações
- [x] Remover prazo, urgência e arquivo das especificações
- [x] Exibir endereço da loja em Retirada na Loja
- [x] Exibir transportadora, CEP e endereço real nas entregas
- [x] Deixar o prazo exclusivamente no campo Prazo de Entrega
- [x] Validar TypeScript, 8 testes focados, build e diff

## Central do Vendedor — Vendas Loja e vínculo CRM
- [x] Adicionar Vendas Loja sem remover Vendas, apontando para /loja
- [x] Exibir barra flutuante exclusiva do vendedor com busca e associação de cliente
- [x] Vincular cliente CRM e vendedor ao novo pedido público com validação backend
- [x] Exibir vendedor responsável nos Dados do Cliente, com fallback Venda Direta - Site
- [x] Preservar cadastro administrativo opcional/uppercase já implementado
- [x] Validar TypeScript, 10 regressões focadas, build e diff

## Vendas Loja — layout e sessão compartilhada
- [x] Deslocar header e conteúdo abaixo da barra flutuante apenas no modo vendedor
- [x] Criar entrada segura que preserva o cookie HTTP-only e redireciona para /loja
- [x] Validar regressões, TypeScript, build e checkpoint

## Vendas Loja — correção do cabeçalho sob a barra
- [x] Aplicar top de 50px ao Header quando sellerMode estiver ativo
- [x] Manter o conteúdo da loja deslocado sem cobrir hero ou menu
- [x] Atualizar regressão e validar build/checkpoint

## Vendas Loja — sessão comercial reconhecida no e-commerce
- [x] Usar seller.me para reconhecer o vendedor no Header durante sellerMode
- [x] Ocultar Login/Cadastrar e mostrar o perfil do vendedor
- [x] Liberar checkout sem login tradicional usando cliente associado
- [x] Atualizar regressão, validar build e salvar checkpoint

## Vendas Loja — Direct Auth Link por token
- [x] Gerar token JWT temporário e de uso único para o vendedor ativo
- [x] Consumir o token no servidor, criar cookie HTTP-only e redirecionar para a Home
- [x] Impedir retorno à tela pública de login após a entrada válida
- [x] Validar TypeScript, regressão, build e diff

## Vendas Loja — estado visual direto no Header
- [x] Usar sellerMode ou auth_sales_token como condição imediata
- [x] Ocultar Login/Cadastrar sem esperar a query de sessão
- [x] Exibir “Olá, Vendedor” ou o nome retornado pela sessão
- [x] Validar TypeScript, 3 regressões, build e diff

## Vendedor visível na OS e no detalhe do pedido
- [x] Exibir Vendedor no cabeçalho da OS, incluindo Venda Direta (Site)
- [x] Padronizar Vendedor Responsável nos Dados do Cliente do administrador
- [x] Atualizar regressões e validar build/checkpoint

## Pedidos Administrativos — filtro por vendedor
- [x] Adicionar seletor Filtrar por Vendedor com vendedores ativos e Venda Direta (Site)
- [x] Aplicar sellerId/directSite na query checkout.getAllOrders e preservar pedidos excluídos
- [x] Combinar o filtro de vendedor com status e busca sem alterar o restante da listagem
- [x] Validar 6 regressões focadas, TypeScript, build e git diff --check
