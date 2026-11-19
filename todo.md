
## Endereço cadastrado e recálculo final — em andamento
Limpar a consulta de geocodificação do perfil, adicionar cascata segura, corrigir duplicidade visual e garantir cálculo ao abrir Opções de Entrega e após mudanças no configurador.

## Endereço cadastrado e recálculo final — concluído
A consulta do endereço do perfil agora envia ao Nominatim apenas rua, bairro, cidade e UF, sem número duplicado ou complemento, com fallback automático por bairro/cidade e cidade/UF. A faixa verde mantém número e complemento apenas na apresentação, uma única vez. Ao abrir Opções de Entrega com CEP válido, o frete é calculado automaticamente; alterações de variação, medidas, tiragem, prazo e quantidade continuam disparando o recálculo e atualizando a seleção de frete. Regressão direcionada, TypeScript, build e diff aprovados.
