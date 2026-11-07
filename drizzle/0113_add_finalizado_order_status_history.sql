ALTER TABLE `orderStatusHistory`
  MODIFY COLUMN `previousStatus` ENUM('pagamento_aprovado','pagamento_retirada','analisando','com_problemas','em_producao','pronto_entrega','pronto_retirada','saiu_entrega','em_transporte','entregue','finalizado','cancelado') NULL,
  MODIFY COLUMN `newStatus` ENUM('pagamento_aprovado','pagamento_retirada','analisando','com_problemas','em_producao','pronto_entrega','pronto_retirada','saiu_entrega','em_transporte','entregue','finalizado','cancelado') NOT NULL;
