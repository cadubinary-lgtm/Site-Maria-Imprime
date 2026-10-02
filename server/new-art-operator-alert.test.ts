import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const layoutSource = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");
const uploadSource = readFileSync(resolve(root, "server/_core/index.ts"), "utf8");
const routerSource = readFileSync(resolve(root, "server/routers.ts"), "utf8");

describe("alerta operacional de nova arte recebida", () => {
  it("registra o reenvio nos dois fluxos de upload e mantém a notificação do operador", () => {
    expect(uploadSource.match(/preProductionStatus: 'nova_arte_reenviada'/g)?.length).toBeGreaterThanOrEqual(2);
    expect(uploadSource.match(/title: '📨 Nova Arte Reenviada pelo Cliente'/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("conta pedidos únicos com nova arte dentro da fila ativa", () => {
    expect(routerSource).toContain('eq(orderItems.preProductionStatus, "nova_arte_reenviada")');
    expect(routerSource).toContain("const ordersWithNewArt = new Set(");
    expect(routerSource).toContain("novaArteRecebida: ordersWithNewArt.size");
  });

  it("avisa imediatamente quem estiver trabalhando no painel", () => {
    expect(layoutSource).toContain("const previousNewArtCountRef = useRef<number | null>(null);");
    expect(layoutSource).toContain('toast.info("Nova arte recebida"');
    expect(layoutSource).toContain("prepressIndicators?.novaArteRecebida");
  });
});
