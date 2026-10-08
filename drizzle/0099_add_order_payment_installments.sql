CREATE TABLE IF NOT EXISTS `orderPaymentInstallments` (
  `id` int AUTO_INCREMENT NOT NULL,
  `orderId` int NOT NULL,
  `installmentNumber` int NOT NULL,
  `kind` enum('sinal','entrega') NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `status` enum('pendente','aguardando_retirada','pago') NOT NULL DEFAULT 'pendente',
  `paymentMethod` varchar(50),
  `dueAt` bigint,
  `paidAt` bigint,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `orderPaymentInstallments_pk` PRIMARY KEY (`id`),
  CONSTRAINT `orderPaymentInstallments_order_number_unique` UNIQUE (`orderId`, `installmentNumber`)
);
