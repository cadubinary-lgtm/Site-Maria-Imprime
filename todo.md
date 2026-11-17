
## Abertura automática do mapa por cidade — concluído
A busca de CEP sem logradouro agora usa exclusivamente localidade e UF do ViaCEP para centralizar o mapa; o campo permanece vazio e o pino inicial não dispara reverse geocoding. O modal abre automaticamente, o carregamento é encerrado antes da espera e a cotação só ocorre após confirmar. Testes, TypeScript, build e diff aprovados.
