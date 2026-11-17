ALTER TABLE `orders` ADD COLUMN IF NOT EXISTS `deliveryReference` varchar(255) NULL AFTER `deliveryComplement`;
