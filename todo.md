# Correção definitiva do item 2/2

A fila de produção agora inclui itens em `pronto_retirada` ou `pronto_entrega` enquanto a etiqueta ainda não foi impressa, normalizando-os visualmente como `Acabamento Finalizado` para permitir a primeira impressão. A query compartilhada traz os campos de impressão por item, e pedidos com etiquetas pendentes continuam na Fila prioritária mesmo quando o status macro já avançou.

O detalhe administrativo continua mostrando a reimpressão vinculada ao `orderItemId` individual quando a primeira etiqueta já foi impressa. TypeScript, 34 testes focados, build e diff check foram aprovados.

## Lixeira de pedidos — concluído
- Pedidos em `deletedOrders` e auditorias não restauradas ficam ocultos em Todos os Pedidos.
- Restauração mantém o retorno à lista ativa.
- TypeScript, 13 testes focados, build e diff check aprovados.

## Exclusão definitiva idempotente — concluído
Registros permanentemente apagados são ocultados da lixeira e uma repetição por cache antigo retorna sucesso idempotente, sem erro bloqueante.

## Acesso de Operadores Mobile — concluído
Administradores Manus OAuth e administradores locais autorizados conseguem carregar a página; operadores e vendedores continuam bloqueados. TypeScript, 12 testes focados, build e diff check aprovados.

## Perfil Colaborador em Operadores — concluído
Colaborador foi adicionado aos seletores de criação e edição como rótulo operacional do perfil técnico Admin, sem alterar schema, autenticação, permissões ou fluxo dos demais perfis. TypeScript, 8 testes focados, build e diff check aprovados.

## Mutations de Operadores Admin — concluído
Criação, edição, permissões, senha, ativação/desativação e exclusão agora usam um gate que aceita OAuth administrativo via Manus ou sessão local de administrador. Operadores e vendedores continuam bloqueados. TypeScript, 9 testes focados, build e diff check aprovados.
