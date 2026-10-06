CREATE TABLE IF NOT EXISTS `deletedOrderAudits` (
  `id` int AUTO_INCREMENT NOT NULL,
  `orderId` int NOT NULL,
  `orderNumber` varchar(100) NOT NULL,
  `clientName` varchar(255),
  `deletedByAdminId` int,
  `deletedByAdminName` varchar(255),
  `deletionReason` varchar(1000) NOT NULL,
  `deletedAt` bigint NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `deletedOrderAudits_id` PRIMARY KEY(`id`)
);
