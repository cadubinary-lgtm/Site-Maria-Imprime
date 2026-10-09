CREATE TABLE IF NOT EXISTS `product_price_tiers` (
  `id` int AUTO_INCREMENT NOT NULL,
  `product_id` int NOT NULL,
  `min_quantity` int NOT NULL,
  `max_quantity` int,
  `unit_price` decimal(10,2) NOT NULL,
  `position` int NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `product_price_tiers_pk` PRIMARY KEY(`id`),
  CONSTRAINT `product_price_tiers_product_min_quantity_idx` UNIQUE(`product_id`,`min_quantity`)
);
