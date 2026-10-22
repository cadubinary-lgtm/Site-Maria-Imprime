/**
 * A busca da navegação aceita nomes de menus, não credenciais.
 * Navegadores podem ignorar autocomplete=off e preencher o e-mail salvo
 * quando a página contém um campo de token com type=password.
 */
export function normalizeAdminMenuSearch(value: string): string {
  return value.includes("@") ? "" : value;
}
