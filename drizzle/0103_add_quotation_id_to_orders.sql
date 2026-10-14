ALTER TABLE `orders`
  ADD COLUMN `quotationId` int NULL;

CREATE INDEX `orders_quotation_id_idx` ON `orders` (`quotationId`);
