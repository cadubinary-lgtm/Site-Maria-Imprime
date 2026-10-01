
## Cálculo global do cartão
- [x] Adicionar configuração editável de percentual global em Produtos
- [x] Aplicar a taxa sobre Pix ou revendedor no configurador, cards públicos, checkout e backend
- [x] Preservar os campos legados sem utilizá-los como regra de cobrança
- [x] Aplicar migration segura no banco e cobrir a fórmula com testes
- [x] Validar TypeScript, regressões focadas, build e diff
- [x] Criar checkpoint WebDev

## Correção — Remover valor fixo de cartão dos produtos
- [x] Substituir os campos fixos por taxa percentual global em Novo Produto, Editar e Preço rápido
- [x] Remover validações e payloads que dependem do preço fixo por produto
- [x] Atualizar os valores administrativos exibidos para usar a taxa global
- [x] Cobrir a ausência dos campos legados em regressão e validar build/checkpoint
- [x] Criar checkpoint WebDev desta correção dos formulários de cartão global

## Ajuste — Acréscimo Cartão editável
- [x] Renomear os painéis de taxa para Acréscimo Cartão
- [x] Permitir editar e salvar a taxa global diretamente em Novo Produto, Editar e Preço rápido
- [x] Manter a taxa única global e refletir a atualização entre as telas
- [x] Cobrir a interação em regressão e validar TypeScript/build
- [x] Criar checkpoint WebDev do Acréscimo Cartão editável

## Ajuste — Campo neutro de Acréscimo Cartão
- [x] Remover destaque visual, botão e texto auxiliar do campo
- [x] Salvar exclusivamente ao pressionar Enter
- [x] Padronizar altura e aparência com Pix e Revendedor
- [x] Atualizar regressão, validar TypeScript/build
- [x] Criar checkpoint WebDev do campo neutro de Acréscimo Cartão

## Correção — Fundo do Acréscimo Cartão
- [x] Aplicar fundo branco ao campo sem alterar valor, cálculo ou salvamento
- [x] Cobrir a aparência em regressão e validar TypeScript/build
- [ ] Criar checkpoint WebDev do fundo branco do Acréscimo Cartão
