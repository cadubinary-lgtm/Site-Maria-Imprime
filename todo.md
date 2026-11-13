
## Busca unificada de clientes — concluída
- [x] Fazer o Novo Orçamento usar a base geral de clientes no Admin e na Central do Vendedor; o fluxo operacional reutiliza o mesmo `AdminQuotationForm` quando acessa essa rota.
- [x] Bloquear definitivamente o autofill do Chrome no campo de cliente; os campos ficam fora de formulário com autocomplete ativo e a regressão cobre essa proteção.
- [x] Pesquisar por nome, CPF/CNPJ normalizado ou e-mail e exibir Nome, documento e e-mail nessa ordem.
- [x] Reutilizar exatamente a consulta consolidada de Todos os Clientes, incluindo balcão/site/revendedor/agência ativos.
- [x] Garantir busca case-insensitive, CPF/CNPJ normalizado e e-mail, com regressão e validação final.
