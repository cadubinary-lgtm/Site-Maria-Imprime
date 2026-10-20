ALTER TABLE `adminAccounts`
  ADD COLUMN `accountScope` enum('administrator','operator') NOT NULL DEFAULT 'administrator' AFTER `role`;

UPDATE `adminAccounts`
SET `accountScope` = 'operator'
WHERE `role` IN ('production', 'seller');
