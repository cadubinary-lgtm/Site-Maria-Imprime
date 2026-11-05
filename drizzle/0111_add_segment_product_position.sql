ALTER TABLE `productSegments`
  ADD COLUMN `position` INT NOT NULL DEFAULT 0 AFTER `segmentId`;

UPDATE `productSegments` ps
INNER JOIN `products` p ON p.`id` = ps.`productId`
SET ps.`position` = p.`displayOrder`;
