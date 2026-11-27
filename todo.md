
## Hotfix atual — crash de produção no cálculo de limites
- [x] Tornar o conversor de limites seguro para item undefined e objetos legados.
- [x] Adicionar regressão para limites aninhados e fallback sem crash.
- [x] Validar testes, TypeScript, build e diff.
- [x] Salvar checkpoint e atualizar a publicação.

- [x] Adicionar toggle de envio de arte por produto, com padrão true e ocultação segura no configurador
- [x] Propagar a configuração para carrinho, Checkout e Ordem de Serviço, exibindo "Arte pronta / Padrão do produto" quando aplicável.
- [x] Aplicar migration incremental 0047_add_show_artwork_upload e registrar no journal.
- [x] Validar: 21 testes direcionados, pnpm check, pnpm build e git diff --check.

## Evolução atual — seletor de envio de arquivo
- [x] Substituir o switch de Novo Produto e Editar Produto por Arte Completa, Apenas Logo e Oculto.
- [x] Persistir `artworkUploadMode` com fallback legado `showArtworkUpload`.
- [x] Atualizar configurador, carrinho, Checkout e Ordem de Serviço com títulos e rótulos específicos.
- [x] Criar e aplicar a migration incremental 0048_add_artwork_upload_mode.
- [x] Validar: 8 testes direcionados, pnpm check, pnpm build e git diff --check.
