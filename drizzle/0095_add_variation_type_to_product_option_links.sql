ALTER TABLE `productVariationOptionLinks`
  ADD COLUMN `variationTypeId` INT NULL AFTER `productId`;

UPDATE `productVariationOptionLinks` AS link
INNER JOIN `variationOptions` AS vo ON vo.`id` = link.`variationOptionId`
SET link.`variationTypeId` = vo.`variationTypeId`
WHERE link.`variationTypeId` IS NULL;

ALTER TABLE `productVariationOptionLinks`
  MODIFY COLUMN `variationTypeId` INT NOT NULL,
  ADD CONSTRAINT `pvopt_type_fk`
    FOREIGN KEY (`variationTypeId`) REFERENCES `variationTypes` (`id`) ON DELETE CASCADE;
