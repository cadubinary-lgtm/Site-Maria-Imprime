ALTER TABLE `products` ADD COLUMN IF NOT EXISTS `freeShippingRules` LONGTEXT NULL;
UPDATE `products` SET `freeShippingRules` = '{}' WHERE `freeShippingRules` IS NULL OR `freeShippingRules` = '';
ALTER TABLE `products` MODIFY COLUMN `freeShippingRules` LONGTEXT NOT NULL;
