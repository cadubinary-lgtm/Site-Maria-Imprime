CREATE TABLE `homePromotionSettings` (
	`id` int NOT NULL,
	`imageUrl` text NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `homePromotionSettings_id` PRIMARY KEY(`id`)
);
