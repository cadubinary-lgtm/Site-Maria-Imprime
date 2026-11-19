
## Foco inicial do modal de endereço — concluído
O campo Bairro recebe foco automaticamente quando está vazio; quando já vem preenchido pelo ViaCEP, o foco inicial permanece no campo Número. O foco do Ponto de referência não foi alterado. TypeScript, build e diff aprovados.

## Endereço padrão do cliente logado — concluído
ProductDetail e CartPage consultam o perfil completo, preenchem CEP formatado, rua, número, complemento, bairro, cidade e UF, geocodificam o endereço e calculam o frete automaticamente sem abrir modais. Snapshots recebem `customerId` para preservar edições manuais da sessão e evitar que outro perfil reutilize cache antigo. O Checkout mantém prioridade para o snapshot confirmado e usa os dados do perfil quando não há alteração nesta compra. TypeScript, build e diff aprovados.
