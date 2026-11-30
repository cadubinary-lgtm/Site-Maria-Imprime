-- Limite individual de parcelas no cartão por produto e snapshot do carrinho.
-- DEFAULT 12 preserva produtos e itens existentes.
ALTER TABLE `products` ADD COLUMN `maxInstallments` int NOT NULL DEFAULT 12;
ALTER TABLE `cartItems` ADD COLUMN `maxInstallments` int NOT NULL DEFAULT 12;
