import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("checkout existing account login link", () => {
  const root = process.cwd();
  const checkout = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
  const login = readFileSync(resolve(root, "client/src/pages/ecommerce/CustomerLogin.tsx"), "utf8");

  it("renders a highlighted login link for both pre-check and backend conflicts", () => {
    expect(checkout).toContain("showExistingAccountLoginNotice");
    expect(checkout).toContain("/login-cliente?email=");
    expect(checkout).toContain("Fazer login para continuar");
    expect(checkout).toContain("Clique aqui");
    expect(checkout).toContain("text-gray-400");
    expect(checkout).not.toContain("underline decoration-2 underline-offset-2");
    expect(checkout).toContain("text-pink-600");
    expect(checkout).toContain("result.exists");
    expect(checkout).toContain("httpStatus === 409");
  });

  it("prefills the customer email received from the login link", () => {
    expect(login).toContain("new URLSearchParams(window.location.search).get(\"email\")");
    expect(login).toContain("name=\"email\"");
  });
});
