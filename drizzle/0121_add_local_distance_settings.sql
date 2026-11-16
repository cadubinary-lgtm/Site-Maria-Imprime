ALTER TABLE logisticsSettings
  ADD COLUMN localOriginAddress VARCHAR(255) NULL,
  ADD COLUMN localOriginLatitude DECIMAL(10,7) NULL,
  ADD COLUMN localOriginLongitude DECIMAL(10,7) NULL,
  ADD COLUMN localDeliveryRadiusKm DECIMAL(10,2) NOT NULL DEFAULT 50,
  ADD COLUMN localDistanceBands LONGTEXT NULL;
