-- Ordenação específica por produto para grupos e opções de variação.
ALTER TABLE `productVariationOptionLinks`
  ADD COLUMN `position` int NOT NULL DEFAULT 0;

CREATE TABLE `productVariationTypeOrders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `productId` int NOT NULL,
  `variationTypeId` int NOT NULL,
  `position` int NOT NULL DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `productVariationTypeOrders_product_type_unique` (`productId`, `variationTypeId`),
  CONSTRAINT `pvtorder_product_fk` FOREIGN KEY (`productId`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `pvtorder_type_fk` FOREIGN KEY (`variationTypeId`) REFERENCES `variationTypes` (`id`) ON DELETE CASCADE
);

UPDATE `productVariationOptionLinks` l
INNER JOIN `variationOptions` o ON o.`id` = l.`variationOptionId`
SET l.`position` = o.`order`;
