ALTER TABLE `customer_accounts`
  MODIFY COLUMN `firstName` varchar(100) NULL,
  MODIFY COLUMN `lastName` varchar(100) NULL,
  MODIFY COLUMN `email` varchar(255) NULL,
  MODIFY COLUMN `passwordHash` varchar(255) NULL;
