ALTER TABLE `cashFlowEntries`
  ADD COLUMN `paymentMethod` varchar(50) NULL AFTER `referenceType`;

ALTER TABLE `sellerCommissionPayments`
  ADD COLUMN `paymentMethod` varchar(50) NOT NULL DEFAULT 'pix' AFTER `paidAt`;
