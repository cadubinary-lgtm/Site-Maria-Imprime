ALTER TABLE customer_accounts
  ADD COLUMN activationAt BIGINT NULL,
  ADD COLUMN activationMethod ENUM('email', 'cpf') NULL,
  ADD COLUMN activationSource VARCHAR(60) NULL;
