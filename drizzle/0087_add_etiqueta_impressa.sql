ALTER TABLE `orderItemExpeditions`
  ADD COLUMN `etiqueta_impressa` boolean NOT NULL DEFAULT false;

UPDATE `orderItemExpeditions`
  SET `etiqueta_impressa` = true
  WHERE `labelPrintCount` > 0;
