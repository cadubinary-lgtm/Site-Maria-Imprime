ALTER TABLE `storeSettings`
  ADD COLUMN `expeditionMobilePin` varchar(4) DEFAULT '1234';

INSERT INTO `storeSettings` (`id`, `expeditionMobilePin`)
VALUES (1, '1234')
ON DUPLICATE KEY UPDATE `expeditionMobilePin` = COALESCE(NULLIF(`expeditionMobilePin`, ''), '1234');
