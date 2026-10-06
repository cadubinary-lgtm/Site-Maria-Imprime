ALTER TABLE `deletedOrderAudits`
  ADD COLUMN `permanentlyDeletedAt` bigint NULL,
  ADD COLUMN `permanentlyDeletedByAdminId` int NULL,
  ADD COLUMN `permanentlyDeletedByAdminName` varchar(255) NULL;
