import ClientsManager from "./ClientsManager";

export function RevendedoresUnificados() {
  return <ClientsManager defaultType="revendedor" title="Revendedores" />;
}

export function AgenciasUnificadas() {
  return <ClientsManager defaultType="agencia" title="Agências" />;
}
