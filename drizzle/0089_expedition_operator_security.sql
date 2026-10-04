ALTER TABLE `storeSettings`
  ADD COLUMN `expeditionQrExpirationDays` int NOT NULL DEFAULT 30;

ALTER TABLE `adminAccounts`
  ADD COLUMN `expeditionPinHash` varchar(255) NULL,
  ADD COLUMN `expeditionSector` varchar(80) NULL;

CREATE TABLE IF NOT EXISTS `expeditionAuditLogs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `operatorId` int NULL,
  `operatorName` varchar(150) NOT NULL,
  `sector` varchar(80) NOT NULL,
  `action` varchar(120) NOT NULL,
  `orderId` int NOT NULL,
  `orderItemId` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `expeditionAuditLogs_orderId_idx` (`orderId`),
  KEY `expeditionAuditLogs_operatorId_idx` (`operatorId`),
  KEY `expeditionAuditLogs_createdAt_idx` (`createdAt`)
);
