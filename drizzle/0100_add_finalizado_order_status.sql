ALTER TABLE `orders`
  MODIFY COLUMN `status` ENUM('aguardando_pagamento','pagamento_aprovado','pagamento_retirada','analisando','com_problemas','em_producao','pronto_entrega','pronto_retirada','saiu_entrega','em_transporte','entregue','finalizado','cancelado') NOT NULL;
