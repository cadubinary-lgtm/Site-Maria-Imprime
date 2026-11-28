
## Ajuste anterior — modal de envio sem CEP fantasma e submodais interativos
- [x] Remover qualquer CEP/endereço/coordenada padrão quando não existir endereço salvo ou confirmado.
- [x] Corrigir empilhamento/foco entre CartShippingChangeModal, modal de endereço e mapa.
- [x] Garantir callbacks de CEP, localização, mapa, salvar endereço, seleção e confirmação sincronizando o estado persistido e as consultas do carrinho.
- [x] Criar regressões, validar testes, TypeScript, build e diff.
- [x] Salvar checkpoint publicável após todas as validações.

## Ajuste atual — isolamento de endereço entre logout, visitante e carrinho
- [x] Centralizar a limpeza dos snapshots cart_delivery_address, checkout_delivery_address e checkout_cep.
- [x] Limpar imediatamente o endereço do cliente ao sair e invalidar as queries do carrinho na troca de identidade.
- [x] Ignorar snapshots associados a outro cliente no modal de alteração de envio, sem apagar endereço confirmado do visitante atual.
- [x] Limpar snapshots ao usar Limpar carrinho e preservar preenchimento automático do cliente logado.
- [x] Adicionar regressões e validar testes, TypeScript, build e diff.
- [x] Salvar checkpoint publicável após todas as validações.
