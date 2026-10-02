CREATE TABLE `orderItemExpeditions` (
  `id` int AUTO_INCREMENT NOT NULL,
  `orderId` int NOT NULL,
  `orderItemId` int NOT NULL,
  `status` enum('aguardando_expedicao','pronto_retirada','em_transporte','entregue') NOT NULL DEFAULT 'aguardando_expedicao',
  `labelPrintCount` int NOT NULL DEFAULT 0,
  `labelLastPrintedAt` timestamp NULL,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `orderItemExpeditions_id` PRIMARY KEY(`id`),
  CONSTRAINT `orderItemExpeditions_orderItemId_unique` UNIQUE(`orderItemId`)
);
