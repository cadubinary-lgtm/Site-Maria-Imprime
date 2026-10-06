ALTER TABLE `deletedOrderAudits`
  ADD COLUMN IF NOT EXISTS `snapshotJson` longtext NULL,
  ADD COLUMN IF NOT EXISTS `restoredAt` bigint NULL,
  ADD COLUMN IF NOT EXISTS `restoredByAdminId` int NULL,
  ADD COLUMN IF NOT EXISTS `restoredByAdminName` varchar(255) NULL;
