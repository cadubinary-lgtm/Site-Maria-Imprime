ALTER TABLE `products`
  CHANGE COLUMN `motoMaxWidthCm` `motoMaxWidthM` DECIMAL(10,2) NOT NULL DEFAULT 1,
  CHANGE COLUMN `motoMaxHeightCm` `motoMaxHeightM` DECIMAL(10,2) NOT NULL DEFAULT 1,
  CHANGE COLUMN `motoMaxLengthCm` `motoMaxLengthM` DECIMAL(10,2) NOT NULL DEFAULT 1;

UPDATE `products`
SET
  `motoMaxWidthM` = `motoMaxWidthM` / 100,
  `motoMaxHeightM` = `motoMaxHeightM` / 100,
  `motoMaxLengthM` = `motoMaxLengthM` / 100;
