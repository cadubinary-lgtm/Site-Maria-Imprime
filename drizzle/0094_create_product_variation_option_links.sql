-- Vínculo individual de opções globais por produto.
-- Preserva registros legados para o histórico e migra a configuração ativa por IDs.
CREATE TABLE IF NOT EXISTS `productVariationOptionLinks` (
  `id` int AUTO_INCREMENT NOT NULL,
  `productId` int NOT NULL,
  `variationOptionId` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `productVariationOptionLinks_id` PRIMARY KEY(`id`),
  CONSTRAINT `productVariationOptionLinks_product_option_unique` UNIQUE(`productId`, `variationOptionId`),
  CONSTRAINT `pvopt_product_fk` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  CONSTRAINT `pvopt_option_fk` FOREIGN KEY (`variationOptionId`) REFERENCES `variationOptions`(`id`) ON DELETE CASCADE
);

INSERT INTO `variationTypes` (`productId`, `globalVariationId`, `type`, `name`, `slug`, `description`, `selectionType`, `visualType`, `order`, `isRequired`, `isActive`, `scope`)
SELECT NULL, NULL, legacy.`type`, legacy.`name`, legacy.`slug`, legacy.`description`, legacy.`selectionType`, legacy.`visualType`, MIN(legacy.`order`), MAX(legacy.`isRequired`), MAX(legacy.`isActive`), legacy.`scope`
FROM `variationTypes` legacy
LEFT JOIN `variationTypes` globalType ON globalType.`productId` IS NULL AND globalType.`name` = legacy.`name` AND COALESCE(globalType.`scope`, '') = COALESCE(legacy.`scope`, '')
WHERE legacy.`productId` IS NOT NULL AND legacy.`globalVariationId` IS NULL AND globalType.`id` IS NULL
GROUP BY legacy.`type`, legacy.`name`, legacy.`slug`, legacy.`description`, legacy.`selectionType`, legacy.`visualType`, legacy.`scope`;

UPDATE `variationTypes` legacy
JOIN `variationTypes` globalType ON globalType.`productId` IS NULL AND globalType.`name` = legacy.`name` AND COALESCE(globalType.`scope`, '') = COALESCE(legacy.`scope`, '')
SET legacy.`globalVariationId` = globalType.`id`
WHERE legacy.`productId` IS NOT NULL AND legacy.`globalVariationId` IS NULL;

INSERT INTO `variationOptions` (`variationTypeId`, `name`, `description`, `priceModifier`, `calculationType`, `order`)
SELECT DISTINCT legacyType.`globalVariationId`, legacyOption.`name`, legacyOption.`description`, legacyOption.`priceModifier`, legacyOption.`calculationType`, legacyOption.`order`
FROM `variationOptions` legacyOption
JOIN `variationTypes` legacyType ON legacyType.`id` = legacyOption.`variationTypeId`
LEFT JOIN `variationOptions` globalOption ON globalOption.`variationTypeId` = legacyType.`globalVariationId` AND globalOption.`name` = legacyOption.`name`
WHERE legacyType.`productId` IS NOT NULL AND legacyType.`globalVariationId` IS NOT NULL AND globalOption.`id` IS NULL;

INSERT IGNORE INTO `productVariationOptionLinks` (`productId`, `variationOptionId`)
SELECT legacyType.`productId`, globalOption.`id`
FROM `variationTypes` legacyType
JOIN `products` product ON product.`id` = legacyType.`productId`
JOIN `variationOptions` legacyOption ON legacyOption.`variationTypeId` = legacyType.`id`
JOIN `variationOptions` globalOption ON globalOption.`variationTypeId` = legacyType.`globalVariationId` AND globalOption.`name` = legacyOption.`name`
WHERE legacyType.`productId` IS NOT NULL AND legacyType.`globalVariationId` IS NOT NULL;
