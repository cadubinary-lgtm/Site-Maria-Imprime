
## Bairro obrigatório e editável no endereço — concluído
A normalização agora usa termos intermediários do `display_name` entre rua e cidade e tenta os níveis 15, 14 e 13 antes de desistir quando não há bairro estruturado. O modal “Complete o endereço de entrega” recebeu o campo Bairro pré-preenchido e editável; alterações são persistidas no snapshot do produto/carrinho e chegam ao Checkout. 11 regressões de geocodificação, TypeScript, build e diff aprovados.
