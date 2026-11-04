ALTER TABLE `adminAccounts`
  MODIFY COLUMN `role` ENUM('superadmin','admin','colaborador','production','seller') NOT NULL DEFAULT 'admin';
