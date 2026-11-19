
## Bairro no reverse geocoding — concluído
A normalização agora verifica `suburb`, `neighbourhood`, `quarter`, `city_district`, `village`, `hamlet`, `locality` e `residential`, nessa ordem. Quando a resposta detalhada tem rua/número mas não tem bairro, é feita consulta complementar no zoom 14 e o bairro encontrado é incorporado ao endereço formatado. O mapa e a geolocalização do navegador reutilizam o helper, mantendo a propagação para modal, tela e Checkout. 10 regressões, TypeScript, build e diff aprovados.
