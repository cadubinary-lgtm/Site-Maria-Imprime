ALTER TABLE `orders`
  MODIFY COLUMN `paymentStatus` ENUM('pendente','parcial','pago','falhou') NOT NULL DEFAULT 'pendente';
