CREATE TABLE `orderRefundAudits` (
  `id` int AUTO_INCREMENT NOT NULL,
  `orderId` int NOT NULL,
  `refundMethod` enum('pix','cartao_credito','dinheiro','credito_loja') NOT NULL,
  `transactionCode` varchar(120) NOT NULL,
  `reason` text NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `createdBy` int,
  `createdByName` varchar(150),
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `orderRefundAudits_id` PRIMARY KEY(`id`)
);
