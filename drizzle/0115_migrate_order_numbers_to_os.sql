-- Migra os identificadores públicos sem alterar os IDs técnicos dos pedidos.
-- A ordem é cronológica e determinística por createdAt + id.
CREATE TEMPORARY TABLE order_number_migration (
  id INT NOT NULL PRIMARY KEY,
  oldOrderNumber VARCHAR(100) NOT NULL,
  newOrderNumber VARCHAR(100) NOT NULL
);

INSERT INTO order_number_migration (id, oldOrderNumber, newOrderNumber)
SELECT
  id,
  orderNumber,
  CONCAT('O.S. ', LPAD(1000 + ROW_NUMBER() OVER (ORDER BY createdAt ASC, id ASC), 4, '0'))
FROM orders;

UPDATE orders AS o
INNER JOIN order_number_migration AS m ON m.id = o.id
SET o.orderNumber = m.newOrderNumber;

UPDATE financeiro AS f
INNER JOIN order_number_migration AS m ON m.id = f.pedidoId
SET f.orderNumber = m.newOrderNumber;

UPDATE paymentReceipts AS r
INNER JOIN order_number_migration AS m ON m.id = r.orderId
SET r.orderNumber = m.newOrderNumber;

UPDATE deletedReceipts AS r
INNER JOIN order_number_migration AS m ON m.id = r.orderId
SET r.orderNumber = m.newOrderNumber;

UPDATE deletedOrderAudits AS a
INNER JOIN order_number_migration AS m ON m.id = a.orderId
SET a.orderNumber = m.newOrderNumber;

UPDATE sellerCommissions AS c
INNER JOIN order_number_migration AS m ON m.id = c.orderId
SET c.orderNumberSnapshot = m.newOrderNumber;

UPDATE companySettings
SET nextOsNumber = (SELECT COUNT(*) + 1001 FROM order_number_migration)
WHERE id = 1;

DROP TEMPORARY TABLE order_number_migration;

ALTER TABLE companySettings ALTER COLUMN nextOsNumber SET DEFAULT 1001;
