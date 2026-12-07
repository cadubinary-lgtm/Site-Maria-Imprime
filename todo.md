

## Investigação atual — frete grátis não aparecia para o comprador
- [x] Garantir que regras locais por km solicitem distância mesmo quando o CEP também coincide com uma faixa local por CEP.
- [x] Validar a correção com testes focados, `pnpm check`, `pnpm build` e `git diff --check`.

## Correção atual — snapshots 2x2m não bloqueavam MOTO no carrinho
- [x] Corrigir o parser para reconhecer o formato compacto `2x2m` salvo pelo configurador.
- [x] Usar `customDimensions` como fonte prioritária na elegibilidade local, mesmo quando `calculationType` vier ausente ou inconsistente.
- [x] Aplicar a mesma regra no CartPage, CartSidePanel, modal Alterar forma de envio, alertas, ProductDetail e Checkout.
- [x] Cobrir os cenários 1×2 → 2×2 e carrinho misto 1×2 + 2×2.

### Validação atual
Foram aprovados 70 testes focados, `pnpm check`, `pnpm build` e `git diff --check`. O build mantém apenas avisos preexistentes sobre chunks grandes, `jspdf` e configuração legada do pnpm.

## Correção em validação — regras ausentes no carrinho e apagadas na edição
- [x] Devolver os snapshots de frete grátis na leitura de carrinhos de cliente e visitante; recuperar somente snapshots nulos a partir do produto sem sobrescrever regras explícitas; normalizar booleanos SQL 0/1.
- [x] Preservar regras omitidas na edição e enviar as regras do produto no configurador.
- [x] Contabilizar valor e peso unitário do produto em configuração, substituindo apenas o item editado na prévia.
- [x] Testar cotação elegível, recarga do carrinho, edição, perda de elegibilidade e limites existentes sem mudar faixas comerciais.
- [x] Executar 150 testes focados, TypeScript, build e diff aprovados.

Validação na interface da prévia: CEP 28907-090, distância 2,4224 km, lona 1 × 2 m (R$ 120 / 1 kg) mostrou Moto grátis; inclusão e recarga do carrinho mantiveram Grátis; edição do mesmo item para 1 × 3 m (R$ 180 / 1,5 kg) manteve Grátis; quantidade 4 (6 kg) recotou para Carro R$ 35; modal Alterar forma de envio também mostrou apenas Carro R$ 35 e retirada. Item temporário removido, sem criação de pedido ou pagamento. Não foram alteradas faixas, limites, dimensões, prazos, layout ou código do Checkout. CEP/endereços fora de 1–15 km continuam inelegíveis conforme regra existente.

## Correção solicitada — custo efetivo do frete grátis sobre a base 9a9c6094
- [x] Aplicar elegibilidade reativa ao valor cobrado em CartSidePanel, CartPage, CheckoutPage e ProductDetail, sem alterar modalidades/limites nem as consultas do carrinho.
- [x] Preservar preço normal da cotação para exibição riscada e restauração ao perder elegibilidade.
- [x] Validar valor, peso, itens e distância/UF em testes e conferir os fluxos afetados.
- [x] Executar `pnpm check` e `pnpm build` uma vez cada, sequencialmente, com aprovação.

Validação desta rodada: 74 testes focados aprovados em seis arquivos e `git diff --check` aprovado. O helper financeiro reavalia regras por produto e limites globais com os valores atuais; a cotação preserva preço original e metadados, inclusive quando a opção selecionada é simplificada. Mantidas as consultas de carrinho e o schema da base restaurada, sem recuperar os campos separados de produtos revertidos pelo usuário.

Interface real: CEP 28907-090 a 2,4224 km, Lona 1 × 3 m, 1,5 kg, subtotal R$ 180 mostrou Moto com R$ 15 riscado, Frete Grátis e total R$ 180 em CartPage, CartSidePanel e ProductDetail. Quantidade 4, 6 kg, retornou a Carro R$ 35, total R$ 755. Ao reduzir pela interface para quantidade 3, 4,5 kg, o Checkout mostrou Moto com R$ 15 riscado, Frete Grátis e total R$ 540 após a recotação. Não foi enviado pedido nem pagamento. O item temporário 8370003 foi removido e a API confirmou o carrinho de teste vazio; snapshots de endereço da sessão de teste foram limpos.

A faixa comercial real da Lona permanece 1–15 km, mínimo R$ 100 e máximo 5 kg. O endereço testado no CEP 28908-200 foi cotado a 0,7164 km, fora do limite mínimo, e deve manter o frete pago; nenhuma regra comercial foi alterada para forçar gratuidade. O build contém apenas os avisos preexistentes de chunks grandes, jspdf e configuração legada do pnpm.

## Quadro dinâmico de limites no bloco Medidas — ProductDetail
- [x] Atualizar somente texto/estado informativo para MOTO, CARRO ou Transportadora usando as avaliações existentes, sem mudar regras/cotações/carrinho/Checkout.
- [x] Validar os três estados e a reatividade de medidas/peso com regressão e interface.
- [x] Executar `pnpm check` e depois `pnpm build` uma vez cada, aprovados, preparando checkpoint publicável.

Alteração funcional restrita ao JSX do quadro de Medidas em ProductDetail. Usa `localDeliveryEligibility` já calculada, sem nova regra de frete. Interface conferida sem adicionar itens: 1 × 5 m mostrou MOTO (largura 1,50 m, peso 5 kg); 2 × 5 m mostrou alerta amarelo de CARRO (peso máximo 20 kg); 10 × 5 m mostrou limite de CARRO excedido e orientação para Transportadora; retorno a 1 × 5 m restaurou MOTO. Foram aprovados 27 testes (6 de renderização do JSX real e 21 de elegibilidade existente), check e build sequenciais uma vez cada e diff sem erros. Permanecem apenas avisos preexistentes do build.

## Banner de Frete Grátis na Home com controle administrativo
- [x] Inserir a arte original abaixo de Acesso rápido e acima dos destaques, responsiva e sem recorte.
- [x] Abrir modal acessível de regras e produtos participantes, sem alterar cálculos nem cards.
- [x] Reutilizar upload existente e persistência isolada para substituir/ativar/desativar o banner no Admin.
- [x] Testar desktop/mobile; executar check e build uma vez cada, sequencialmente, aprovados; preparar checkpoint.

Arte original preservada no storage público, sem recorte, com w-full/h-auto/object-contain. Configurações do site → Banners da Home permite trocar imagem, restaurar arte original e ocultar/exibir apenas o banner (não controla campanhas). Migration aditiva 0132 gerada com drizzle-kit sobre o schema isolado, revisada e aplicada; cria somente homePromotionSettings. O modal lê projeções públicas de produtos ativos e limites de campanha, sem expor credenciais de logística ou alterar elegibilidade/cotações. Mostra faixas locais, descontos na retirada, UFs participantes e links para os produtos.

Validação: 57 testes aprovados (helper informativo, contratos de interface e router com autenticação/banco simulados); pnpm check seguido de pnpm build, uma vez cada, aprovados. Conferidas capturas desktop 1280 px, Home mobile 390 px e tela administrativa autenticada da prévia. Clique real abriu modal com a Lona participante e sua faixa atualmente cadastrada; imagem carregada com object-fit contain, largura 1233 px e altura proporcional 125 px. Ações protegidas de salvar/ocultar e validação de imagem cobertas nos testes; não foi feito login novo nem alteração de credenciais. Carrinho, Checkout, ProductDetail, cards e regras de frete permanecem sem alterações. Apenas avisos preexistentes de pnpm/chunks/jspdf no build.

## Controle explícito do Banner de Frete Grátis (Home) no Admin
- [x] Reutilizar o card existente em Configurações do site → Banners da Home, explicitando título, status Ativo/Oculto e botão Trocar / Enviar nova imagem, sem duplicar configuração.
- [x] Validar upload, padrão do caminhão rosa, salvamento e leitura pública de imagem/status com clique de regras preservado.
- [x] Executar testes focados, pnpm check e pnpm build uma única vez cada sequencialmente; preparar checkpoint.

O controle completo já existia na versão cda90982 restaurada. A alteração desta rodada limita-se ao título exato Banner de Frete Grátis (Home), ao status textual Ativo/Oculto ligado ao rascunho do switch e ao rótulo Trocar / Enviar nova imagem. Upload direto existente, botão Salvar banner, restauração da imagem original, banco, query pública e clique para regras foram reaproveitados sem alterações. Captura autenticada do WebDev confirma o card com a arte do caminhão rosa, Ativo e todos os botões na rota /admin/configuracoes-site/banners. O navegador interativo separado estava sem sessão; não foi feito login, upload nem alteração dos dados persistidos nesta rodada. Validação funcional coberta pelos testes existentes do router com banco/autenticação simulados e contratos da UI.

60 testes focados aprovados; pnpm check e pnpm build uma vez cada, sequencialmente, exit 0; git diff --check aprovado. Somente AdminHomeBanners.tsx, seu teste e todo.md alterados. Nenhuma mudança em Home, cards, frete, carrinho, Checkout, schema ou dados. Avisos preexistentes de pnpm, jspdf e chunks grandes preservados.
