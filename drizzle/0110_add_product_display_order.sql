ALTER TABLE `products`
  ADD COLUMN `displayOrder` INT NOT NULL DEFAULT 0 AFTER `isActive`;

UPDATE `products`
SET `displayOrder` = `id`
WHERE `displayOrder` = 0;
