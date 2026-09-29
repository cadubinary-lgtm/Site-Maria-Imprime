-- Armazena o texto completo das exigências e mensagens enviadas ao cliente no histórico do item.
ALTER TABLE orderItemLogs ADD COLUMN details TEXT NULL;
