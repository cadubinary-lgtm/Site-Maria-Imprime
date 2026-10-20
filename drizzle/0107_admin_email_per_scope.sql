ALTER TABLE `adminAccounts`
  DROP INDEX `adminAccounts_email_unique`,
  ADD UNIQUE INDEX `adminAccounts_email_scope_unique` (`email`, `accountScope`);
