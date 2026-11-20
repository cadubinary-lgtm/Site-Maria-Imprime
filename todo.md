
## Endereço cadastrado e recálculo final — em andamento
Limpar a consulta de geocodificação do perfil, adicionar cascata segura, corrigir duplicidade visual e garantir cálculo ao abrir Opções de Entrega e após mudanças no configurador.

## Endereço cadastrado e recálculo final — concluído
A consulta do endereço do perfil agora envia ao Nominatim apenas rua, bairro, cidade e UF, sem número duplicado ou complemento, com fallback automático por bairro/cidade e cidade/UF. A faixa verde mantém número e complemento apenas na apresentação, uma única vez. Ao abrir Opções de Entrega com CEP válido, o frete é calculado automaticamente; alterações de variação, medidas, tiragem, prazo e quantidade continuam disparando o recálculo e atualizando a seleção de frete. Regressão direcionada, TypeScript, build e diff aprovados.

## Correção do erro de Hooks no ProductDetail — concluído
O Hook de cálculo automático ao abrir Opções de Entrega foi movido para antes dos retornos condicionais de carregamento/produto não encontrado, garantindo a mesma ordem de Hooks em todas as renderizações. Regressões de CEP e autoavanço, TypeScript, build e git diff --check aprovados.

## Modal Complete o endereço — Bairro e Enter
- [x] Persistir e exibir o Bairro digitado no produto, carrinho, Checkout e O.S.
- [x] Permitir salvar o modal pressionando Enter em Bairro, Número ou Ponto de referência.

## Editar endereço salvo na faixa verde
- [x] Adicionar botão Editar no endereço do ProductDetail e CartPage.
- [x] Reabrir o modal existente sem alterar cálculo ou persistência.

## Formatação única do endereço na faixa verde
- [x] Reconstruir o texto sem duplicar número ou Bairro.
- [x] Aplicar o padrão Rua, número - Bairro, Cidade/UF e Referência.
